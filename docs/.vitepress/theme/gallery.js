const connectors = '/guide/connections-and-focus#'
const materials = '/guide/stylesheet-materials#'

export const scenes = [
  ['CityBlockScene', 'Raise the skyline', '/examples/city-block', 'Geometry parameters and traffic'],
  ['BasicScene', 'Shape a ceramic block', '/guide/', 'A slider and a Vue ref'],
  ['BlockScene', 'Repeat a building', '/guide/buildings', 'Components, keys and focus'],
  ['LightingScene', 'Move a studio light', '/guide/lighting', 'Shadows and reflections'],
  ['RoofScene', 'Extrude a roof', '/guide/roof', 'A custom Three.js mesh'],
  ['ReactiveLayoutScene', 'Rearrange equipment', '/guide/layouts', 'Spatial hierarchy'],
  ['CompositionScene', 'Stop a cache', '/guide/composability', 'Composition recipes and links'],
  ['Visuals', 'Recover a service', '/guide/live-data', 'Load and health'],
  ['ConnectorFlowScene', 'Send requests', '/guide/particles', 'Particle motion on a route'],
  ['BotanicalScene', 'Grow a specimen', '/guide/procedural-geometry', 'Procedural geometry'],
  ['InstancesScene', 'Inspect a population', '/guide/large-scenes', 'Keyed instancing'],
  ['RecursiveScene', 'Grow a cube assembly', '/guide/recursive-cubes', 'Recursive modules'],
  ['SimulationScene', 'Seed a colony', '/examples/simulation', 'Cellular automata'],
  ['ConnectorStrategiesScene', 'Bend a route', connectors + 'compare-route-strategies', 'Four routing strategies'],
  ['ConnectorPortsScene', 'Move a port', connectors + 'try-named-and-normalized-ports', 'Surfaces and coordinates'],
  ['ConnectorTemplatesScene', 'Connect a café', connectors + 'publish-ports-from-a-reusable-component', 'Component ports'],
  ['ConnectorNetworksScene', 'Share a trunk', connectors + 'see-shared-route-structure', 'Buses and bundles'],
  ['ConnectorFocusScene', 'Inspect a connection', connectors + 'pick-a-route-and-focus-its-endpoints', 'Picking and focus'],
  ['MaterialCyberpunkScene', 'Study a finish', materials + 'precision-foundry', 'Material channels'],
  ['MaterialStylesScene', 'Override a surface', materials + 'try-composing-and-removing-overrides', 'Shared styles'],
  ['MaterialAlphaScene', 'Compare transparency', materials + 'compare-the-three-alpha-modes', 'Blend and mask'],
  ['MaterialHoverScene', 'Highlight a part', materials + 'try-independent-hover-transitions', 'Independent transitions'],
]
