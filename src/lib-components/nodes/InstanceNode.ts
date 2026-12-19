import { ChannelQueue, channelValue } from '../ChannelQueue.js'
import { instanceBlocks } from './InstanceChannels.js'
import { InstanceBufferWriter } from '../three/InstanceBufferWriter.js'
import { watchSceneEffect } from '../diagnostics/sceneErrors.js'
import type { Base } from '@/lib-components/nodes/Base.js'
import { MaterialController } from '../styling/MaterialController.js'
import { resolveMaterialBinding, type VxMaterialBinding } from '../styling/stylesheets.js'
import * as THREE from 'three'
import { markRaw, shallowReactive, computed, type WatchStopHandle } from 'vue'
import { Node } from '@/lib-components/nodes/Node.js'
import type { VuetrexStage } from '@/lib-components/three/stage.js'
import type { VxEventMap } from '@/lib-components/three/element3d.js'
import * as THREEx from '@/lib-components/three/three.imports.js'
import { resolveNodeEffects, type VxNodeEffects } from '../scene/composer.js'

/** A canonical keyed item for callers that do not already have domain objects with IDs. */
export interface InstanceItem<T> {
    id: string
    data: T
}

/** Maps a semantic item to the GPU attributes supported by the first instancing draft. */
export interface InstanceEncoding<T> {
    transform(item: T, index: number): THREE.Matrix4
    color(item: T, index: number): THREE.ColorRepresentation | THREE.Color
    visible?(item: T, index: number): boolean
    /** Optional semantic bloom membership/gain for this keyed instance. */
    effects?(item: T, index: number): Pick<VxNodeEffects, 'bloom' | 'bloomGain'> | undefined
}

/** Added to VxMouseEvent when a raycast hits one member of an instance batch. */
export interface InstanceHit<T> {
    id: string
    item: T
    instanceIndex: number
}

export type InstanceKey<T> = keyof T | string | ((item: T, index: number) => string)
export type InstanceGeometry = THREE.BufferGeometry | (() => THREE.BufferGeometry)
export type InstanceAnchor = 'base' | 'center' | 'origin'

interface InstanceState<T> {
    text: string
    items: readonly T[]
    keyBy: InstanceKey<T>
    encoding?: InstanceEncoding<T>
    geometry?: InstanceGeometry
    material?: VxMaterialBinding
    anchor: InstanceAnchor
}

function nextCapacity(required: number): number {
    let capacity = 1
    while (capacity < required) capacity *= 2
    return capacity
}

/**
 * Experimental semantic repeater backed by one THREE.InstancedMesh.
 *
 * It deliberately remains one logical Vuetrex node. Per-item identity is kept
 * in keyed GPU slots and exposed through VxMouseEvent.vxInstance.
 */
export class InstanceNode<T = unknown> extends Node {
    protected override validateChild(child: Base): void {
        if (child.isRenderableNode()) throw new Error('This host accepts declarations only; put visual children in a vx-group.');
    }

    declare protected state: InstanceState<T>

    readonly material: THREE.MeshStandardMaterial

    private stopHandle?: WatchStopHandle
    private materialStopHandle?: WatchStopHandle
    private readonly materialController: MaterialController
    private removed = false
    private mesh?: THREE.InstancedMesh
    private writer?: InstanceBufferWriter
    private capacity = 0
    private geometry?: THREE.BufferGeometry
    private geometrySource?: InstanceGeometry
    private ownsGeometry = false
    private retiredGeometry?: THREE.BufferGeometry
    private bloomMask?: THREE.DataTexture

    private readonly channels = new ChannelQueue()
    private readonly blocks = computed(() => instanceBlocks(this.state.items ?? [], this.state.encoding))
    private readonly topology = channelValue(() => ({
        blocks: this.blocks.value,
        ids: (this.state.items ?? []).map((item, i) => this.semanticId(item, i)),
        geometry: this.state.geometry,
    }))
    private bloomCount = 0
    private bloomDirty = false

    private readonly slotById = new Map<string, number>()
    private readonly hitBySlot: Array<InstanceHit<T> | undefined> = []
    private freeSlots: number[] = []
    private nextSlot = 0

    constructor(stage: VuetrexStage) {
        super(stage)
        this.state = shallowReactive({
            text: '',
            items: [],
            keyBy: 'id',
            encoding: undefined,
            geometry: undefined,
            material: undefined,
            anchor: 'base',
        })
        this.material = stage.createElementMaterial()
        this.materialController = new MaterialController(this.material)
    }

    override setStateValue(key: string, value: unknown): void {
        if (key === 'geometry' && value && (typeof value === 'object' || typeof value === 'function')) {
            this.state.geometry = markRaw(value as InstanceGeometry)
            return
        }
        if (key === 'encoding' && value && typeof value === 'object') {
            this.state.encoding = markRaw(value as InstanceEncoding<T>)
            return
        }
        super.setStateValue(key, value)
    }

    /** Resolve a GPU instance index back to its current semantic item. */
    instanceHitAt(instanceIndex: number): InstanceHit<T> | undefined {
        return this.hitBySlot[instanceIndex]
    }

    /** Resolve one semantic instance to its current world-space bounds. */
    instanceWorldBounds(id: string, target = new THREE.Box3()): THREE.Box3 | undefined {
        const slot = this.slotById.get(id)
        if (slot === undefined || !this.mesh) return undefined

        const localBounds = this.mesh.geometry.boundingBox
        if (!localBounds) {
            this.mesh.geometry.computeBoundingBox()
        }
        if (!this.mesh.geometry.boundingBox) return undefined

        const instanceMatrix = new THREE.Matrix4()
        this.mesh.getMatrixAt(slot, instanceMatrix)
        this.mesh.updateWorldMatrix(true, false)
        instanceMatrix.premultiply(this.mesh.matrixWorld)
        return target.copy(this.mesh.geometry.boundingBox).applyMatrix4(instanceMatrix)
    }

    protected override intrinsicSize(): THREE.Vector3 {
        const bounds = this.encodedBounds.value
        return bounds.isEmpty() ? new THREE.Vector3() : bounds.getSize(new THREE.Vector3())
    }

    override renderOffset(): THREE.Vector3 {
        if (this.state.anchor === 'origin') return new THREE.Vector3()

        const bounds = this.encodedBounds.value
        if (bounds.isEmpty()) return new THREE.Vector3()

        const center = bounds.getCenter(new THREE.Vector3())
        if (this.state.anchor === 'center') return center.multiplyScalar(-1)
        return new THREE.Vector3(-center.x, -bounds.min.y, -center.z)
    }

    syncWithThree(): void {
        if (this.stopHandle || this.removed) return

        this.materialStopHandle = watchSceneEffect(this, () => {
            const binding = resolveMaterialBinding(this.stage.materialStyles?.value, this.state.material)
            this.materialController.update(binding.layers)
        })
        let current: typeof this.topology.value | undefined
        let count = 0
        let slots: number[] = []
        const pending: Array<(slots: readonly number[]) => void> = []
        this.stopHandle = watchSceneEffect(this, () => {
            const topology = this.topology.value
            const rebuild = current !== topology
            if (rebuild) {
                this.channels.clear()
                this.installChannels(topology.blocks, topology.ids, pending)
            }

            // No live slots, buffers or resources change until every dirty field succeeds.
            try {
                this.channels.flush()
                if (rebuild) {
                    const geometry = this.resolveGeometry()
                    slots = this.reconcileSlots(topology.ids)
                    count = slots.reduce((max, slot) => Math.max(max, slot + 1), 0)
                    this.ensureMesh(geometry, nextCapacity(count))
                    this.prepareBloomMask()
                    current = topology
                }
                for (const apply of pending) apply(slots)
            } finally {
                pending.length = 0
            }
            const spatial = this.writer!.commit(count, rebuild ? this.freeSlots : [])
            if (this.bloomDirty && this.bloomMask) {
                this.bloomMask.needsUpdate = true
                this.mesh!.userData.vxInstanceBloomMask = {
                    texture: this.bloomMask, size: this.capacity, any: this.bloomCount > 0,
                }
                this.bloomDirty = false
            }

            const parent = this.nearestAncestorObject()
            const position = this.element.getPosition()
            const moved = this.mesh!.parent !== parent || !this.mesh!.position.equals(position)
            if (this.mesh!.parent !== parent) parent.add(this.mesh!)
            this.mesh!.name = `el-${this.id}`
            this.mesh!.userData.el = this.element
            this.mesh!.position.copy(position)
            this.applyObjectState(this.mesh!)
            if (spatial || moved) {
                this.stage.connectors.update(this.element)
                this.stage.invalidateContentBounds?.()
            }
        }, { flush: 'post' })
    }

    onRemoved(): void {
        if (this.removed) return
        this.removed = true
        this.channels.clear()
        this.materialStopHandle?.()
        if (this.stopHandle) {
            this.stopHandle()
            this.stopHandle = undefined
        }
        this.clearMesh()
        if (this.ownsGeometry) this.geometry?.dispose()
        this.geometry = undefined
        this.materialController.dispose()
        this.stage.invalidateContentBounds?.()
    }

    private semanticId(item: T, index: number): string {
        const key = this.state.keyBy
        const value = typeof key === 'function'
            ? key(item, index)
            : item && typeof item === 'object'
                ? (item as Record<PropertyKey, unknown>)[key as PropertyKey]
                : undefined
        return value === undefined || value === null || value === '' ? String(index) : String(value)
    }

    private reconcileSlots(ids: string[]): number[] {
        const items = this.state.items ?? []
        const activeIds = new Set<string>()
        for (const id of ids) {
            if (activeIds.has(id)) throw new Error(`vx-instances requires unique keys; duplicate key: ${id}`)
            activeIds.add(id)
        }

        for (const [id, slot] of [...this.slotById]) {
            if (!activeIds.has(id)) {
                this.slotById.delete(id)
                this.hitBySlot[slot] = undefined
                this.freeSlots.push(slot)
            }
        }
        this.freeSlots.sort((a, b) => a - b)

        return ids.map((id, index) => {
            let slot = this.slotById.get(id)
            if (slot === undefined) {
                slot = this.freeSlots.shift() ?? this.nextSlot++
                this.slotById.set(id, slot)
            }

            this.hitBySlot[slot] = { id, item: items[index], instanceIndex: slot }
            return slot
        })
    }

    private installChannels(
        blocks: ReturnType<typeof instanceBlocks<T>>, ids: string[],
        pending: Array<(slots: readonly number[]) => void>,
    ): void {
        const encoding = this.state.encoding
        for (const { offset, rows, matrices, visible } of blocks) {
            this.channels.add(() => {
                const transforms = matrices.value
                const visibility = visible.value
                pending.push(slots => {
                    for (let i = 0; i < rows.length; i++) {
                        const index = offset + i
                        this.writer!.writeTransform(slots[index], ids[index], transforms[i], visibility[i])
                    }
                })
            })
            this.channels.add(() => {
                const colors = rows.map((item, i) => new THREE.Color(encoding?.color(item, offset + i) ?? 0xffffff))
                pending.push(slots => {
                    for (let i = 0; i < rows.length; i++) this.writer!.writeColor(slots[offset + i], colors[i])
                })
            })
            if (!encoding?.effects) continue
            const effects = channelValue(() => rows.map((item, i) => resolveNodeEffects(encoding.effects!(item, offset + i))))
            this.channels.add(() => {
                const inherited = this.resolvedNodeEffects()
                const visibility = visible.value
                const gains = effects.value.map((value, i) => {
                    const bloom = value?.bloom ?? inherited.bloom
                    const gain = value?.bloomGain ?? inherited.bloomGain
                    return visibility[i] && bloom === 'include' ? Math.fround(gain) : 0
                })
                pending.push(slots => {
                    for (let i = 0; i < rows.length; i++) this.setBloom(slots[offset + i], gains[i])
                })
            })
        }
    }

    private resolveGeometry(): THREE.BufferGeometry {
        const source = this.state.geometry
        if (this.geometry && source === this.geometrySource) return this.geometry

        const geometry = typeof source === 'function' ? markRaw(source())
            : source ?? markRaw(new THREEx.RoundedBoxGeometry(1, 1, 1, 4, 0.08))
        geometry.computeBoundingBox()
        // Layout can resolve a candidate before the encoding pass has succeeded.
        if (this.ownsGeometry && this.geometry && this.geometry !== geometry) {
            if (this.geometry === this.mesh?.geometry) this.retiredGeometry = this.geometry
            else this.geometry.dispose()
        }
        if (this.retiredGeometry === geometry) this.retiredGeometry = undefined
        this.geometrySource = source
        this.geometry = geometry
        this.ownsGeometry = !source || typeof source === 'function'
        return this.geometry
    }

    private ensureMesh(geometry: THREE.BufferGeometry, capacity: number): void {
        if (this.mesh && this.mesh.geometry === geometry && this.capacity >= capacity) return

        this.clearMesh()
        this.capacity = capacity
        this.mesh = new THREE.InstancedMesh(geometry, this.material, capacity)
        this.writer = new InstanceBufferWriter(this.mesh)
        this.mesh.castShadow = this.stage.shadowsEnabled?.() ?? true
        this.mesh.receiveShadow = this.stage.shadowsEnabled?.() ?? true
        this.element.mesh = this.mesh
        this.subscribeEvents()
    }

    private prepareBloomMask(): void {
        if (!this.state.encoding?.effects) {
            this.bloomMask?.dispose()
            this.bloomMask = undefined
            delete this.mesh!.userData.vxInstanceBloomMask
            return
        }
        if (!this.bloomMask) {
            this.bloomCount = 0
            this.bloomDirty = true
            this.bloomMask = new THREE.DataTexture(new Float32Array(this.capacity), this.capacity, 1, THREE.RedFormat, THREE.FloatType)
            this.bloomMask.minFilter = this.bloomMask.magFilter = THREE.NearestFilter
        }
        for (const slot of this.freeSlots) if (slot < this.capacity) this.setBloom(slot, 0)
    }

    private setBloom(slot: number, value: number): void {
        const data = this.bloomMask!.image.data as Float32Array
        if (data[slot] === value) return
        this.bloomCount += Number(value > 0) - Number(data[slot] > 0)
        data[slot] = value
        this.bloomDirty = true
    }

    private readonly encodedBounds = computed(() => {
        const geometry = this.resolveGeometry()
        const localBounds = geometry.boundingBox ?? new THREE.Box3()
        const result = new THREE.Box3()
        const transformed = new THREE.Box3()
        for (const block of this.blocks.value) {
            const visible = block.visible.value
            const matrices = block.matrices.value
            for (let i = 0; i < matrices.length; i++) {
                if (visible[i]) result.union(transformed.copy(localBounds).applyMatrix4(matrices[i]))
            }
        }
        return result
    })

    private clearMesh(): void {
        if (!this.mesh) return
        this.stage.connectors.remove(this.element)
        if (this.subscribed) {
            const eventMesh = this.mesh as unknown as THREE.Object3D<VxEventMap>
            eventMesh.removeEventListener(Node.CLICK, this.clickListener)
            eventMesh.removeEventListener(Node.DBLCLICK, this.dblclickListener)
            eventMesh.removeEventListener(Node.MOUSE_OVER, this.mouseOverListener)
            eventMesh.removeEventListener(Node.MOUSE_OUT, this.mouseOutListener)
            this.subscribed = false
        }
        this.mesh.removeFromParent()
        this.mesh.dispose()
        this.retiredGeometry?.dispose()
        this.retiredGeometry = undefined
        this.bloomMask?.dispose()
        this.bloomMask = undefined
        this.writer = undefined
        this.mesh = undefined
        this.element.mesh = null
    }
}
