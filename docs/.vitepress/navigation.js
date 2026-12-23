export const nav = [
  { text: 'Guide', link: '/guide/' },
  { text: 'Examples', link: '/examples/' },
  { text: 'API', link: '/api/' },
  { text: 'For agents', link: '/agents' },
]

export const sidebar = [
  {
    text: 'Build a scene',
    items: [
      { text: 'Overview', link: '/' },
      { text: 'Install & raise one box', link: '/guide/' },
      { text: 'Compose a city block', link: '/guide/buildings' },
      { text: 'Light the model', link: '/guide/lighting' },
      { text: 'Design a Three.js roof', link: '/guide/roof' },
      { text: 'Put the street in motion', link: '/examples/city-block' },
    ],
  },
  {
    text: 'Core concepts',
    items: [
      { text: 'Layout & hierarchy', link: '/guide/layouts' },
      { text: 'Interaction & camera', link: '/guide/buildings#keep-the-selected-building-in-focus' },
      { text: 'Materials & textures', link: '/guide/stylesheet-materials' },
      { text: 'Visual design', link: '/guide/visual-design' },
    ],
  },
  {
    text: 'Data-driven scenes',
    items: [
      { text: 'Live data & identity', link: '/guide/live-data' },
      { text: 'Connectors & focus', link: '/guide/connections-and-focus' },
      { text: 'Particles', link: '/guide/particles' },
      { text: 'Procedural geometry', link: '/guide/procedural-geometry' },
      { text: 'Instances & performance', link: '/guide/large-scenes' },
      { text: 'Composition recipes', link: '/guide/composability' },
    ],
  },
  {
    text: 'Advanced rendering',
    collapsed: true,
    items: [
      { text: 'Postprocessing', link: '/guide/composer' },
      { text: 'Custom Three.js shapes', link: '/guide/fixed-shape-extensions' },
      { text: 'Display walls', link: '/guide/display-walls' },
    ],
  },
  {
    text: 'Examples & recipes',
    items: [
      { text: 'Interactive gallery', link: '/examples/' },
      { text: 'Simulation', link: '/examples/simulation' },
      { text: 'Recursive cubes', link: '/guide/recursive-cubes' },
    ],
  },
  {
    text: 'API reference',
    collapsed: true,
    items: [
      { text: 'API index', link: '/api/' },
      { text: 'Scene elements', link: '/api/elements' },
      { text: 'Graph operators', link: '/api/graphs' },
      { text: 'Vuetrex root', link: '/api/vuetrex' },
      { text: 'Stage', link: '/api/stage' },
      { text: 'Composition', link: '/api/composition' },
      { text: 'Composer', link: '/api/composer' },
    ],
  },
  {
    text: 'Tools & support',
    items: [
      { text: 'For coding agents', link: '/agents' },
      { text: 'Troubleshooting', link: '/troubleshooting' },
      { text: 'Scene errors', link: '/guide/scene-errors' },
      { text: 'Migration & release notes', link: '/migration' },
    ],
  },
]
