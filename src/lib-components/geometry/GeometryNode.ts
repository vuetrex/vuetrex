import { ChannelQueue } from '../ChannelQueue.js'
import { MappedGeometry } from './MappedGeometry.js'
import { watchSceneEffect } from '../diagnostics/sceneErrors.js'
import type { Base } from '@/lib-components/nodes/Base.js'
import { MaterialController } from '../styling/MaterialController.js'
import { resolveMaterialBinding, type VxMaterialBinding } from '../styling/stylesheets.js'
import * as THREE from 'three'
import { markRaw, shallowReactive, shallowRef, computed, type ComputedRef, type WatchStopHandle } from 'vue'
import { GeometryEvaluator } from '@/lib-components/geometry/compiler/evaluator.js'
import { geometrySetBounds } from '@/lib-components/geometry/compiler/bounds.js'
import {
    GeometryPrototypeRegistry,
    geometryPrototypePoolFor,
} from '@/lib-components/geometry/compiler/prototypes.js'
import { GeometryRealizer } from '@/lib-components/geometry/compiler/realizer.js'
import {
    boundsDescription,
    describeGeometryGraph,
    geometryWarnings,
    type GeometryRuntimeDiagnostics,
    type GeometryUpdateKind,
} from '@/lib-components/geometry/diagnostics.js'
import type {
    GeometryHit,
    GeometryParameterValues,
    GeometryRecord,
    GeometryRecordSelector,
    GeometrySet,
    GeometrySource,
} from '@/lib-components/geometry/types.js'
import { isGeometrySource } from '@/lib-components/geometry/graph.js'
import { Node } from '@/lib-components/nodes/Node.js'
import type { VuetrexStage } from '@/lib-components/three/stage.js'
import { resolveNodeEffects, type VxNodeEffects } from '../scene/composer.js'

export type GeometryAnchor = 'base' | 'center' | 'origin'
export type GeometryMaterialChannels = Readonly<Record<string, VxMaterialBinding>>
export type GeometryEffectChannels = Readonly<Record<string, VxNodeEffects>>

interface ProceduralGeometryState {
    graph?: GeometrySource
    parameters: GeometryParameterValues
    material?: VxMaterialBinding
    materials: GeometryMaterialChannels
    materialEffects: GeometryEffectChannels
    anchor: GeometryAnchor
    text: string
}

export class GeometryNode extends Node {
    protected override validateChild(child: Base): void {
        if (child.isRenderableNode()) throw new Error('This host accepts declarations only; put visual children in a vx-group.');
    }

    declare protected state: ProceduralGeometryState

    readonly group = new THREE.Group()
    readonly material: THREE.MeshStandardMaterial
    private readonly materialController: MaterialController
    private removed = false

    private readonly prototypes: GeometryPrototypeRegistry
    private readonly compilation = new ChannelQueue()
    private mapping?: MappedGeometry
    private readonly realizer: GeometryRealizer
    private readonly compiledBounds = shallowRef(new THREE.Box3())
    private readonly compiledSet = shallowRef<GeometrySet>({ records: [] })
    private readonly realizationRevision = shallowRef(0)
    private compileStopHandle?: WatchStopHandle
    private placementStopHandle?: WatchStopHandle
    private materialStopHandle?: WatchStopHandle
    private evaluationCount = 0
    private evaluationMs = 0
    private updateKind: GeometryUpdateKind = 'empty'
    private topologyBuildCount = 0

    constructor(stage: VuetrexStage) {
        super(stage)
        this.state = shallowReactive({
            graph: undefined,
            parameters: {},
            material: undefined,
            materials: {},
            materialEffects: {},
            anchor: 'base',
            text: '',
        })
        this.prototypes = new GeometryPrototypeRegistry(geometryPrototypePoolFor(stage))
        this.material = stage.createElementMaterial()
        this.materialController = new MaterialController(this.material)
        this.realizer = new GeometryRealizer(
            this.group,
            this.material,
            () => this.stage.shadowsEnabled?.() ?? true,
        )
        this.element.mesh = this.group
    }

    override setStateValue(key: string, value: unknown): void {
        const normalized = key.indexOf('-') >= 0
            ? key.replace(/-([a-z])/g, (_, character) => character.toUpperCase())
            : key
        if (normalized === 'graph') {
            if (value !== undefined && value !== null && !isGeometrySource(value)) {
                throw new TypeError('vx-geometry requires its graph prop to be a GeometrySource.')
            }
            this.state.graph = value ? markRaw(value as GeometrySource) : undefined
            return
        }
        if (normalized === 'parameters' || normalized === 'materials' || normalized === 'materialEffects') {
            if (value !== undefined && value !== null && (typeof value !== 'object' || Array.isArray(value))) {
                throw new TypeError(`vx-geometry ${normalized} must be an object.`)
            }
            if (normalized === 'parameters') {
                this.state.parameters = (value ?? {}) as GeometryParameterValues
            } else if (normalized === 'materials') {
                this.state.materials = (value ?? {}) as GeometryMaterialChannels
            } else {
                this.state.materialEffects = Object.freeze(Object.fromEntries(Object.entries(value ?? {}).map(([name, effects]) =>
                    [name, resolveNodeEffects(effects) ?? Object.freeze({})])))
            }
            return
        }
        if (normalized === 'anchor') {
            if (value !== 'base' && value !== 'center' && value !== 'origin') {
                throw new TypeError(`vx-geometry anchor must be 'base', 'center', or 'origin'; received '${String(value)}'.`)
            }
            this.state.anchor = value
            return
        }
        super.setStateValue(key, value)
    }

    protected override intrinsicSize(): THREE.Vector3 {
        const bounds = this.compiledBounds.value
        return bounds.isEmpty() ? new THREE.Vector3() : bounds.getSize(new THREE.Vector3())
    }

    override renderOffset(): THREE.Vector3 {
        if (this.state.anchor === 'origin' || this.compiledBounds.value.isEmpty()) return new THREE.Vector3()
        const bounds = this.compiledBounds.value
        const center = bounds.getCenter(new THREE.Vector3())
        if (this.state.anchor === 'center') return center.multiplyScalar(-1)
        return new THREE.Vector3(-center.x, -bounds.min.y, -center.z)
    }

    instanceHitAt(instanceIndex: number, object?: THREE.Object3D): GeometryHit<unknown> | undefined {
        return this.realizer.instanceHitAt(instanceIndex, object)
    }

    recordsOf(selector: GeometryRecordSelector): readonly GeometryRecord[] {
        return this.compiledSet.value.records.filter(record => recordMatches(record, selector))
    }

    localBoundsOf(selector: GeometryRecordSelector, target = new THREE.Box3()): THREE.Box3 | undefined {
        const records = this.recordsOf(selector)
        if (records.length === 0) return undefined
        return geometrySetBounds({ records }, target)
    }

    worldBoundsOf(selector: GeometryRecordSelector, target = new THREE.Box3()): THREE.Box3 | undefined {
        if (!this.localBoundsOf(selector, target)) return undefined
        this.group.updateWorldMatrix(true, false)
        return target.applyMatrix4(this.group.matrixWorld)
    }

    instanceWorldBounds(id: string, target = new THREE.Box3()): THREE.Box3 | undefined {
        return this.worldBoundsOf({ item: id }, target)
            ?? this.worldBoundsOf(id, target)
    }

    syncWithThree(): void {
        if (this.compileStopHandle || this.removed) return

        // Templates often replace the parameter bag on each render. Track only
        // the names actually read by a branch of the immutable graph.
        const parameters = computed(() => {
            const graph = this.state.graph
            if (graph?.kind !== 'parameter-map') return this.state.parameters
            const fields = new Map<string, ComputedRef<unknown>>()
            return new Proxy<GeometryParameterValues>({}, {
                get: (_, name: string) => {
                    let field = fields.get(name)
                    if (!field) {
                        field = computed(() => this.state.parameters[name])
                        fields.set(name, field)
                    }
                    return field.value
                },
            })
        })
        let input: GeometrySet = { records: [] }
        this.compilation.add(() => {
            const graph = this.state.graph
            this.prototypes.beginCompilation()
            this.mapping?.dispose()
            this.mapping = undefined
            const evaluator = new GeometryEvaluator(this.prototypes, parameters.value)
            if (graph?.kind === 'parameter-map') {
                input = evaluator.mappingInput(graph)
                this.mapping = new MappedGeometry(graph, input, parameters.value)
            } else {
                input = graph ? evaluator.evaluate(graph) : { records: [] }
            }
            // A semantic ID change must refresh picking and connector selectors.
            for (const record of input.records) itemId(record.context.item)
        })
        let previous: Evaluation | undefined
        this.compileStopHandle = watchSceneEffect(this, () => {
            if (this.parent.value === null) return
            const start = currentTime()
            const priorCreations = this.prototypes.sharedCreationCount
            try {
                const rebuild = this.compilation.flush()
                const patch = this.mapping?.flush()
                const set = patch?.set ?? input
                if (!rebuild && patch && previous) {
                    this.realizer.patch(patch.changed.values())
                    this.updateKind = !set.records.length ? 'empty' : patch.changed.size ? 'attributes' : 'unchanged'
                    if (patch.spatial) {
                        this.compiledBounds.value = geometrySetBounds(set)
                        this.realizationRevision.value++
                    }
                } else {
                    const batchChanged = this.realizer.realize(set)
                    const changes = compareEvaluation(previous, set)
                    const spatial = batchChanged || changes.spatial
                    previous = changes.current
                    this.updateKind = changes.kind
                    if (spatial) this.compiledBounds.value = geometrySetBounds(set)
                    if (spatial || changes.structure) this.realizationRevision.value++
                }
                this.compiledSet.value = markRaw(set)
                this.topologyBuildCount += this.prototypes.sharedCreationCount - priorCreations
                this.evaluationCount++
                this.evaluationMs = currentTime() - start
            } catch (error) {
                previous = undefined
                this.realizer.realize({ records: [] })
                this.compiledSet.value = { records: [] }
                this.compiledBounds.value = new THREE.Box3()
                this.realizationRevision.value++
                throw error
            } finally {
                this.prototypes.endCompilation()
            }
        }, { flush: 'post' })

        this.materialStopHandle = watchSceneEffect(this, () => {
            const styles = this.stage.materialStyles?.value
            const binding = resolveMaterialBinding(styles, this.state.material)
            this.materialController.update(binding.layers)
            this.realizer.updateMaterials(this.state.materials, binding.layers, styles)
            this.realizer.updateEffects(this.state.materialEffects)
        }, { flush: 'post' })

        this.placementStopHandle = watchSceneEffect(this, () => {
            void this.realizationRevision.value
            if (this.parent.value === null) return
            const parent = this.nearestAncestorObject()
            if (this.group.parent !== parent) parent.add(this.group)
            this.group.position.copy(this.element.getPosition())
            this.realizer.updateIdentity(this.element, this.id, this.disabled)
            this.applyObjectState(this.group)
            this.subscribeEvents()
            this.stage.connectors.update(this.element)
            this.stage.reconcileConnections?.()
            this.stage.invalidateContentBounds?.()
        }, { flush: 'post' })
    }

    onRemoved(): void {
        if (this.removed) return
        this.removed = true
        this.compileStopHandle?.()
        this.placementStopHandle?.()
        this.materialStopHandle?.()
        this.compileStopHandle = undefined
        this.placementStopHandle = undefined
        this.materialStopHandle = undefined
        if (this.subscribed && this.element.mesh) {
            this.element.mesh.removeEventListener(Node.CLICK, this.clickListener)
            this.element.mesh.removeEventListener(Node.DBLCLICK, this.dblclickListener)
            this.element.mesh.removeEventListener(Node.MOUSE_OVER, this.mouseOverListener)
            this.element.mesh.removeEventListener(Node.MOUSE_OUT, this.mouseOutListener)
            this.subscribed = false
        }
        this.stage.connectors.remove(this.element)
        this.compilation.clear()
        this.mapping?.dispose()
        this.mapping = undefined
        this.realizer.dispose()
        this.prototypes.dispose()
        this.compiledSet.value = { records: [] }
        this.compiledBounds.value = new THREE.Box3()
        this.group.removeFromParent()
        this.materialController.dispose()
        this.element.mesh = null
        this.stage.invalidateContentBounds?.()
    }

    /** Exposed for diagnostics and focused tests; callers should use measuredSize for layout. */
    localBounds(target = new THREE.Box3()): THREE.Box3 {
        return target.copy(this.compiledBounds.value)
    }

    /** Number of compatible mesh prototype batches in the current realization. */
    get instanceBatchCount(): number {
        return this.realizer.batchCount
    }

    /** Number of generated topology prototypes retained by this node. */
    get prototypeCount(): number {
        return this.prototypes.size
    }

    /** Number of topology buffers shared by all procedural nodes on this stage. */
    get sharedPrototypeCount(): number {
        return this.prototypes.sharedSize
    }

    geometryDiagnostics(): GeometryRuntimeDiagnostics | null {
        const graph = this.state.graph
        if (!graph) return null
        const set = this.compiledSet.value
        return Object.freeze({
            graph: describeGeometryGraph(graph),
            recordCount: set.records.length,
            prototypeCount: new Set(set.records.map(record => record.prototype.signature)).size,
            materialKeys: Object.freeze([...new Set(set.records.map(record => record.materialKey))].sort()),
            groups: Object.freeze([...new Set(set.records.flatMap(record => record.groups))].sort()),
            bounds: boundsDescription(this.compiledBounds.value),
            warnings: geometryWarnings(graph, set),
            evaluationCount: this.evaluationCount,
            evaluationMs: this.evaluationMs,
            updateKind: this.updateKind,
            batchCount: this.realizer.batchCount,
            localPrototypeCount: this.prototypes.size,
            sharedPrototypeCount: this.prototypes.sharedSize,
            topologyBuildCount: this.topologyBuildCount,
        })
    }
}

interface Evaluation {
    set: GeometrySet
    topology: Set<string>
    // The application may mutate an item in place between evaluations.
    itemIds: (string | undefined)[]
}

function compareEvaluation(previous: Evaluation | undefined, set: GeometrySet) {
    const topology = new Set<string>()
    const itemIds: (string | undefined)[] = []
    let spatial = previous?.set.records.length !== set.records.length
    let structure = spatial
    let attributes = false

    for (const [index, record] of set.records.entries()) {
        topology.add(record.prototype.signature)
        const id = itemId(record.context.item)
        itemIds.push(id)
        const prior = previous?.set.records[index]
        if (!previous || !prior) continue

        const identityChanged = record.key !== prior.key || record.prototype.signature !== prior.prototype.signature
        const moved = record.visible !== prior.visible || !record.matrix.equals(prior.matrix)
        spatial ||= identityChanged || moved
        attributes ||= moved || !record.color.equals(prior.color)
        structure ||= identityChanged || record.materialKey !== prior.materialKey
            || record.context.domainKey !== prior.context.domainKey || id !== previous.itemIds[index]
            || record.groups.length !== prior.groups.length
            || record.groups.some((group, i) => group !== prior.groups[i])
    }

    let kind: GeometryUpdateKind
    if (!set.records.length) kind = 'empty'
    else if (!previous) kind = 'initial'
    else if (topology.size !== previous.topology.size || [...topology].some(key => !previous.topology.has(key))) {
        kind = 'topology'
    } else if (structure) kind = 'structure'
    else kind = attributes ? 'attributes' : 'unchanged'
    return { current: { set, topology, itemIds }, spatial, structure, kind }
}

function itemId(item: unknown): string | undefined {
    if (!item || typeof item !== 'object' || !('id' in item)) return undefined
    const value = (item as Record<string, unknown>).id
    return value === undefined || value === null || value === '' ? undefined : String(value)
}

function recordMatches(record: GeometryRecord, selector: GeometryRecordSelector): boolean {
    if (typeof selector === 'string') {
        return record.key === selector
            || record.groups.includes(selector)
            || itemId(record.context.item) === selector
            || record.context.domainKey === selector
    }
    return (selector.group === undefined || record.groups.includes(selector.group))
        && (selector.material === undefined || record.materialKey === selector.material)
        && (selector.item === undefined || itemId(record.context.item) === String(selector.item))
}

function currentTime(): number {
    return typeof performance === 'undefined' ? Date.now() : performance.now()
}
