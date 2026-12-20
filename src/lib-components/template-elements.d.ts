import type { DefineComponent, VNode, VNodeProps } from 'vue'
import type { builtinElementTags } from './compiler.js'
import type {
    VxBoxProps, VxGeometryProps, VxGroupProps, VxInstanceProps, VxLayerProps, VxMeshProps,
    VxNodeProps, VxPanelProps, VxRingProps, VxSpacerProps, VxWedgeProps,
} from './root-api.js'
import type { VxMouseEvent } from './three/stage.js'
import type { VxLightingProps } from './three/lighting/LiveLighting.js'
import type { VxCameraProps, VxEnvironmentProps, VxFloorProps } from './scene/declarations.js'
import type { VxComposerOptions } from './scene/composer-api.js'
import type { DisplayWallState } from './nodes/DisplayWall.js'
import type { ParticleNodeState } from './particles/ParticleNode.js'
import type { ConnectorGraphHostEvents } from './nodes/ConnectorGraphHost.js'
import type {
    ConnectorEdgeDeclarationRecord, ConnectorHostProps, ConnectorPortDeclarationRecord,
} from './connectors/template-api.js'

// Static template attributes reach the renderer as strings. Only widen top-level
// scalar inputs, never numbers or booleans inside bound objects such as materials.
type Attributes<Props> = {
    [K in keyof Props]: Props[K]
        | (number extends Props[K] ? `${number}` : never)
        | (boolean extends Props[K] ? '' | 'true' | 'false' : never)
}
type NodeEvents = {
    [K in 'onClick' | 'onDblclick' | 'onPointerenter' | 'onPointerleave']?: (event: VxMouseEvent) => void
}
type Spatial<Props> = DefineComponent<Attributes<Props> & NodeEvents>
type EdgeProps = Omit<ConnectorEdgeDeclarationRecord, 'key'> & { key: string | number }
// ComposerDeclaration only coerces enabled. Effect options require bound values.
type ComposerProps = Omit<VxComposerOptions, 'enabled'> & Attributes<Pick<VxComposerOptions, 'enabled'>>

// Keep items as the inference source for inline key-by and encoding callbacks.
type Instances = <Item>(props: Attributes<VxInstanceProps<Item>> & NodeEvents & VNodeProps) => VNode

interface SceneElements {
    'vx-environment': DefineComponent<Attributes<VxEnvironmentProps>>
    'vx-lighting': DefineComponent<Attributes<VxLightingProps>>
    'vx-camera': DefineComponent<Attributes<VxCameraProps>>
    'vx-floor': DefineComponent<Attributes<VxFloorProps>>
    'vx-composer': DefineComponent<ComposerProps>
    'vx-group': Spatial<VxGroupProps>
    'vx-layer': Spatial<VxLayerProps>
    'vx-row': Spatial<VxGroupProps>
    'vx-stack': Spatial<VxGroupProps>
    'vx-ring': Spatial<VxRingProps>
    'vx-panel': Spatial<VxPanelProps>
    'vx-spacer': Spatial<VxSpacerProps>
    'vx-box': Spatial<VxBoxProps>
    'vx-cylinder': Spatial<VxMeshProps>
    'vx-wedge': Spatial<VxWedgeProps>
    'vx-instances': Instances
    'vx-geometry': Spatial<VxGeometryProps>
    'vx-particles': Spatial<VxNodeProps & Partial<ParticleNodeState>>
    'vx-display-wall': Spatial<VxNodeProps & Partial<DisplayWallState>>
    'vx-connectors': DefineComponent<Attributes<ConnectorHostProps> & ConnectorGraphHostEvents>
    'vx-edge': DefineComponent<Attributes<EdgeProps> & ConnectorGraphHostEvents>
    'vx-port': DefineComponent<Attributes<ConnectorPortDeclarationRecord>>
}

// vue-tsc does not read Vite's isCustomElement predicate. Limit its view to the
// exact built-in tags, without registering any components in the Vue runtime.
declare module 'vue' {
    interface GlobalComponents extends Pick<SceneElements, typeof builtinElementTags[number]> {}
}
