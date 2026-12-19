import { MaterialController } from '../../styling/MaterialController.js'
import { resolveMaterialBinding, type VxMaterialBinding, type MaterialStyles } from '../../styling/stylesheets.js'
import * as THREE from 'three'
import type { Element3d } from '@/lib-components/three/element3d.js'
import type {
    GeometryHit,
    GeometryPrototype,
    GeometryRecord,
    GeometrySet,
} from '@/lib-components/geometry/types.js'
import { applyResolvedMaterial, readMaterial } from '@/lib-components/nodes/material.js'
import type { VxMaterialProps } from '@/lib-components/styling/types.js'
import { resolveMaterial } from '@/lib-components/styling/resolveMaterial.js'
import type { VxNodeEffects } from '../../scene/composer.js'

import { InstanceBufferWriter } from '../../three/InstanceBufferWriter.js'

function nextCapacity(required: number): number {
    let capacity = 1
    while (capacity < required) capacity *= 2
    return capacity
}

interface MeshBatch {
    writer: InstanceBufferWriter
    prototype: GeometryPrototype
    materialKey: string
    mesh: THREE.InstancedMesh
    capacity: number
    slotByKey: Map<string, number>
    hitBySlot: Array<GeometryHit<unknown> | undefined>
    freeSlots: number[]
    nextSlot: number
}

interface LineEntry {
    line: THREE.Line
    material: THREE.LineBasicMaterial
    materialKey: string
    recordColor: THREE.Color
}

export class GeometryRealizer {
    private readonly batches = new Map<string, MeshBatch>()
    private readonly batchByObject = new WeakMap<THREE.Object3D, MeshBatch>()
    private readonly lines = new Map<string, LineEntry>()
    private readonly lineHitByObject = new WeakMap<THREE.Object3D, GeometryHit<unknown>>()
    private readonly channelMaterials = new Map<string, MaterialController>()
    private materialChannels: Readonly<Record<string, VxMaterialBinding>> = {}
    private readonly defaults: VxMaterialProps
    private baseLayers: readonly VxMaterialProps[] = []
    private styles: MaterialStyles = {}
    private materialEffects: Readonly<Record<string, VxNodeEffects>> = {}

    constructor(
        readonly group: THREE.Group,
        readonly material: THREE.MeshStandardMaterial,
        private readonly shadowsEnabled: () => boolean,
    ) { this.defaults = readMaterial(material) }

    realize(set: GeometrySet): boolean {
        let spatial = false
        const meshRecords = new Map<string, GeometryRecord[]>()
        const lineRecords = new Map<string, GeometryRecord>()
        const activeMaterialKeys = new Set<string>()
        for (const record of set.records) {
            activeMaterialKeys.add(record.materialKey)
            if (record.prototype.topology === 'mesh') {
                const batchKey = `${record.prototype.signature}\u0000${record.materialKey}`
                const records = meshRecords.get(batchKey) ?? []
                records.push(record)
                meshRecords.set(batchKey, records)
            } else {
                lineRecords.set(`${record.prototype.signature}\u0000${record.materialKey}\u0000${record.key}`, record)
            }
        }

        for (const [batchKey, batch] of [...this.batches]) {
            if (meshRecords.has(batchKey)) continue
            spatial = true
            this.removeBatch(batch)
            this.batches.delete(batchKey)
        }
        for (const [batchKey, records] of meshRecords) spatial = this.writeBatch(batchKey, records) || spatial

        for (const [key, entry] of [...this.lines]) {
            if (lineRecords.has(key)) continue
            spatial = true
            entry.line.removeFromParent()
            entry.material.dispose()
            this.lines.delete(key)
        }
        for (const [key, record] of lineRecords) spatial = this.writeLine(key, record) || spatial
        for (const [key, material] of this.channelMaterials) {
            if (activeMaterialKeys.has(key)) continue
            material.dispose()
            this.channelMaterials.delete(key)
        }
        return spatial
    }

    /** Attribute-only changes from a terminal map with an unchanged input set. */
    patch(records: Iterable<GeometryRecord>): void {
        const touched = new Set<MeshBatch>()
        for (const record of records) {
            const key = `${record.prototype.signature}\u0000${record.materialKey}`
            if (record.prototype.topology === 'line') {
                this.writeLine(`${key}\u0000${record.key}`, record)
                continue
            }
            const batch = this.batches.get(key)!
            const slot = batch.slotByKey.get(record.key)!
            batch.writer.write(slot, record.key, record.matrix, record.color, record.visible)
            touched.add(batch)
        }
        for (const batch of touched) batch.writer.commit(batch.mesh.count, [])
    }

    updateIdentity(element: Element3d, id: string, disabled: boolean): void {
        this.group.name = `el-${id}`
        this.group.userData.el = element
        this.group.userData.vxDisabled = disabled
        this.group.traverse(object => {
            object.userData.el = element
            object.userData.vxDisabled = disabled
            if (object !== this.group && (object as THREE.Mesh).geometry) object.name = `el-${id}`
        })
    }

    updateLineMaterials(): void {
        for (const entry of this.lines.values()) this.updateLineMaterial(entry)
    }

    instanceHitAt(instanceIndex: number, object?: THREE.Object3D): GeometryHit<unknown> | undefined {
        if (object) return this.batchByObject.get(object)?.hitBySlot[instanceIndex]
        if (this.batches.size === 1) return this.batches.values().next().value?.hitBySlot[instanceIndex]
        return undefined
    }

    geometryHitAt(object: THREE.Object3D, instanceIndex?: number): GeometryHit<unknown> | undefined {
        return instanceIndex === undefined
            ? this.lineHitByObject.get(object)
            : this.instanceHitAt(instanceIndex, object)
    }

    dispose(): void {
        for (const batch of this.batches.values()) this.removeBatch(batch)
        this.batches.clear()
        for (const entry of this.lines.values()) {
            entry.line.removeFromParent()
            entry.material.dispose()
        }
        this.lines.clear()
        for (const material of this.channelMaterials.values()) material.dispose()
        this.channelMaterials.clear()
    }

    updateMaterials(channels: Readonly<Record<string, VxMaterialBinding>> = {}, baseLayers: readonly VxMaterialProps[] = [], styles: MaterialStyles = {}): void {
        this.materialChannels = channels
        this.baseLayers = baseLayers
        this.styles = styles
        for (const [key, controller] of this.channelMaterials) this.updateChannel(key, controller)
        for (const batch of this.batches.values()) batch.mesh.material = this.materialFor(batch.materialKey)
        this.updateLineMaterials()
    }

    updateEffects(channels: Readonly<Record<string, VxNodeEffects>> = {}): void {
        this.materialEffects = channels
        for (const batch of this.batches.values()) batch.mesh.userData.vxBloomEffects = channels[batch.materialKey]
        for (const entry of this.lines.values()) entry.line.userData.vxBloomEffects = channels[entry.materialKey]
    }

    private updateChannel(key: string, controller: MaterialController): void {
        const binding = this.materialChannels[key] ?? (Object.hasOwn(this.styles, key) ? key : undefined)
        controller.update([...this.baseLayers, ...resolveMaterialBinding(this.styles, binding).layers])
    }

    get batchCount(): number {
        return this.batches.size
    }

    private makeBatch(prototype: GeometryPrototype, materialKey: string, capacity: number): MeshBatch {
        const mesh = new THREE.InstancedMesh(prototype.geometry, this.materialFor(materialKey), capacity)
        mesh.castShadow = this.shadowsEnabled()
        mesh.receiveShadow = this.shadowsEnabled()
        this.group.add(mesh)
        mesh.userData.vxBloomEffects = this.materialEffects[materialKey]
        const batch: MeshBatch = {
            writer: new InstanceBufferWriter(mesh),
            prototype,
            materialKey,
            mesh,
            capacity,
            slotByKey: new Map(),
            hitBySlot: [],
            freeSlots: [],
            nextSlot: 0,
        }
        this.batchByObject.set(mesh, batch)
        return batch
    }

    private ensureCapacity(batch: MeshBatch, required: number): MeshBatch {
        if (required <= batch.capacity) return batch
        const replacement = this.makeBatch(batch.prototype, batch.materialKey, nextCapacity(required))
        replacement.slotByKey = batch.slotByKey
        replacement.hitBySlot = batch.hitBySlot
        replacement.freeSlots = batch.freeSlots
        replacement.nextSlot = batch.nextSlot
        this.removeBatch(batch)
        return replacement
    }

    private writeBatch(batchKey: string, records: readonly GeometryRecord[]): boolean {
        let batch = this.batches.get(batchKey)
            ?? this.makeBatch(records[0].prototype, records[0].materialKey, nextCapacity(records.length))
        const activeKeys = new Set(records.map(record => record.key))
        for (const [key, slot] of [...batch.slotByKey]) {
            if (activeKeys.has(key)) continue
            batch.slotByKey.delete(key)
            batch.hitBySlot[slot] = undefined
            batch.freeSlots.push(slot)
        }
        batch.freeSlots.sort((a, b) => a - b)

        for (const record of records) {
            if (batch.slotByKey.has(record.key)) continue
            const slot = batch.freeSlots.shift() ?? batch.nextSlot++
            batch.slotByKey.set(record.key, slot)
        }
        batch = this.ensureCapacity(batch, Math.max(1, batch.nextSlot))
        this.batches.set(batchKey, batch)

        const highestSlot = records.reduce((highest, record) => Math.max(highest, batch.slotByKey.get(record.key) ?? -1), -1)
        for (const record of records) {
            const slot = batch.slotByKey.get(record.key)!
            batch.writer.write(slot, record.key, record.matrix, record.color, record.visible)
            batch.hitBySlot[slot] = {
                id: semanticId(record),
                item: record.context.item,
                instanceIndex: slot,
                recordKey: record.key,
                materialKey: record.materialKey,
                groups: record.groups,
            }
        }
        return batch.writer.commit(highestSlot + 1, batch.freeSlots)
    }

    private writeLine(key: string, record: GeometryRecord): boolean {
        let entry = this.lines.get(key)
        const spatial = !entry || entry.line.visible !== record.visible || !entry.line.matrix.equals(record.matrix)
        if (!entry) {
            const material = new THREE.LineBasicMaterial({ color: 0xffffff })
            const line = new THREE.Line(record.prototype.geometry, material)
            line.matrixAutoUpdate = false
            this.group.add(line)
            entry = { line, material, materialKey: record.materialKey, recordColor: record.color.clone() }
            this.lines.set(key, entry)
        }
        entry.line.userData.vxBloomEffects = this.materialEffects[record.materialKey]
        this.lineHitByObject.set(entry.line, {
            id: semanticId(record),
            item: record.context.item,
            instanceIndex: 0,
            recordKey: record.key,
            materialKey: record.materialKey,
            groups: record.groups,
        })
        entry.recordColor.copy(record.color)
        entry.materialKey = record.materialKey
        entry.line.matrix.copy(record.matrix)
        entry.line.matrixWorldNeedsUpdate = true
        entry.line.visible = record.visible
        this.updateLineMaterial(entry)
        return spatial
    }

    private updateLineMaterial(entry: LineEntry): void {
        const channel = this.materialFor(entry.materialKey)
        const mat = entry.material
        const programChanged = mat.transparent !== channel.transparent || (mat.alphaTest > 0) !== (channel.alphaTest > 0)
            || mat.map !== channel.map || mat.toneMapped !== channel.toneMapped
        mat.color.copy(channel.color).multiply(entry.recordColor)
        mat.opacity = channel.opacity
        mat.transparent = channel.transparent
        mat.alphaTest = channel.alphaTest
        mat.map = channel.map
        mat.depthTest = channel.depthTest
        mat.depthWrite = channel.depthWrite
        mat.toneMapped = channel.toneMapped
        if (programChanged) mat.needsUpdate = true
    }

    private removeBatch(batch: MeshBatch): void {
        batch.mesh.removeFromParent()
        batch.mesh.dispose()
    }

    private materialFor(key: string): THREE.MeshStandardMaterial {
        if (key === 'default') return this.material
        let controller = this.channelMaterials.get(key)
        if (!controller) {
            controller = new MaterialController(this.material.clone(), this.defaults)
            this.channelMaterials.set(key, controller)
            this.updateChannel(key, controller)
        }
        return controller.material
    }

}

function semanticId(record: GeometryRecord): string {
    const item = record.context.item
    if (item && typeof item === 'object' && 'id' in item) {
        const id = (item as Record<string, unknown>).id
        if (id !== undefined && id !== null && id !== '') return String(id)
    }
    return record.context.domainKey ?? record.key
}
