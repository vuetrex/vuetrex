import { geo, type Vector3Like } from '@vuetrex/vuetrex'

// Each address is shared by the geometry, the picker and the focus menu.
export const lots = [
  { id: 'maple', name: 'Maple House', floors: 6, x: -1.75, z: -1, width: 1.34, depth: 1.12 },
  { id: 'cedar', name: 'Cedar Tower', floors: 8, x: 0, z: -1.1, width: 1.12, depth: 1.28 },
  { id: 'alder', name: 'Alder Court', floors: 5, x: 1.7, z: -1, width: 1.32, depth: 1.26 },
  { id: 'ash', name: 'Ash Library', floors: 3, x: -1.7, z: 1.02, width: 1.42, depth: 1.12 },
  { id: 'linden', name: 'Linden Hall', floors: 2, x: 0, z: 1.16, width: 1.27, depth: 1.02 },
  { id: 'elm', name: 'Elm Studios', floors: 4, x: 1.72, z: 1.03, width: 1.17, depth: 1.24 },
]

function box(size: Vector3Like, position: Vector3Like, channel: string) {
  return geo.box().transform({ scale: size, translate: position }).material(channel)
}

export function createCityBlock(occupied: boolean) {
  const buildings = lots.map((lot, index) => {
    const pitch = 0.37
    const slabY = 0.325
    const slabHeight = 0.095
    const h = lot.floors * pitch
    const storeys = Array.from({ length: lot.floors }, (_, floor) => floor * pitch)
    const slabs = box([1, slabHeight, 1], [0, 0, 0], 'stone')
      .distribute({ points: storeys.map(y => [0, y + slabY, 0]) })
    // Some facades have full-height fins, others have broad balcony bands.
    const posts = index % 2 ? [-0.45, -0.15, 0.15, 0.45] : [-0.42, 0.42]
    const postWidth = 0.045
    const fins = box([postWidth, h, 0.07], [0, h / 2, 0], 'stone')
      .distribute({ points: posts.flatMap((x): Vector3Like[] => [[x, 0, -0.47], [x, 0, 0.47]]) })
    const sides = fins.transform({ rotate: [0, Math.PI / 2, 0] })
    // Divide the clear span into three equal bays on open balconies.
    const baySpacing = posts.length === 4 ? posts[1] - posts[0] : (posts[1] - posts[0] - postWidth) / 3
    const windows = storeys.flatMap((y, floor) => {
      const x = ((floor + index) % 3 - 1) * baySpacing
      const bottom = floor === 0 ? 0 : y - pitch + slabY + slabHeight / 2
      const centerY = (bottom + y + slabY - slabHeight / 2) / 2
      return [
        box([0.24, 0.21, 0.91], [x, centerY, 0], 'window'),
        box([0.91, 0.21, 0.24], [0, centerY, -x], 'window'),
      ]
    })
    const roof = [
      box([0.9, 0.024, 0.9], [0, h + 0.012, 0], 'roof'),
      box([0.36, 0.19, 0.42], [-0.18, h + 0.115, -0.12], 'stone'),
      box([0.32, 0.015, 0.38], [-0.18, h + 0.215, -0.12], 'roof'),
      box([0.23, 0.08, 0.1], [0.21, h + 0.06, 0], 'metal')
        .distribute({ points: [[0, 0, -0.16], [0, 0, 0], [0, 0, 0.16]] }),
    ]
    const building = geo.join([
      box([0.9, h, 0.9], [0, h / 2, 0], 'facade'),
      slabs, fins, sides, ...roof, ...(occupied ? windows : []),
    ])
    return building.distribute({
      items: [lot], keyBy: 'id',
      position: [lot.x, 0.24, lot.z],
      scale: [lot.width, 1, lot.depth],
    })
  })
  // #region scale
  // Scale each building about its own lot. Keep the parameter map last so
  // Vuetrex can patch the transforms without evaluating the floors again.
  return geo.join(buildings).parameterMap({ scale: geo.param('skyline', [1, 1, 1]) })
  // #endregion scale
}

const halfWidth = 3.35
const halfDepth = 2.75
export const roadLength = 4 * (halfWidth + halfDepth)

/** World units around four straight sections, wrapping at the last corner. */
export function carPose(distance: number) {
  let remaining = distance % roadLength
  if (remaining < 0) remaining += roadLength
  const corners = [
    [-halfWidth, -halfDepth], [halfWidth, -halfDepth],
    [halfWidth, halfDepth], [-halfWidth, halfDepth], [-halfWidth, -halfDepth],
  ]
  for (let side = 0; side < 4; side++) {
    const [x, z] = corners[side]
    const dx = corners[side + 1][0] - x
    const dz = corners[side + 1][1] - z
    const length = Math.hypot(dx, dz)
    if (remaining < length || side === 3) {
      return {
        position: [x + dx * remaining / length, 0.16, z + dz * remaining / length] as const,
        rotation: [0, -Math.atan2(dz, dx), 0] as const,
      }
    }
    remaining -= length
  }
  throw new Error('A closed street must have a segment')
}

export function trafficParameters(count: number, distance: number) {
  return Object.fromEntries(Array.from({ length: count }, (_, index) => {
    const pose = carPose(distance + index * roadLength / count)
    return [[`car-${index}-position`, pose.position], [`car-${index}-rotation`, pose.rotation]]
  }).flat())
}

export function createTraffic(count: number) {
  const colors = [0xbac6cc, 0xf1ece3, 0x44586a, 0xf1ece3, 0xbac6cc]
  const cars = Array.from({ length: count }, (_, index) => ({
    id: `car-${index}`, color: index === 0 ? 0xe44118 : colors[index % colors.length],
    ...carPose(index * roadLength / count),
  }))
  const fleet = { items: cars, keyBy: 'id', position: [0, 0, 0] as const }
  const body = box([0.44, 0.105, 0.215], [0, 0.093, 0], 'car')
  const roof = box([0.225, 0.025, 0.193], [-0.03, 0.226, 0], 'car')
  const cabin = box([0.26, 0.08, 0.19], [-0.03, 0.18, 0], 'facade')
  const lamps = box([0.01, 0.035, 0.055], [0.221, 0.1, 0], 'lamp')
    .distribute({ points: [[0, 0, -0.067], [0, 0, 0.067]] })
  const wheels = box([0.08, 0.08, 0.032], [0, 0.04, 0], 'rubber')
    .distribute({ points: [[-0.14, 0, -0.105], [0.14, 0, -0.105], [-0.14, 0, 0.105], [0.14, 0, 0.105]] })
  return geo.join([
    geo.join([body, roof]).distribute(fleet).parameterMap({ color: ({ item }) => item.color }),
    geo.join([cabin, wheels, lamps]).distribute(fleet),
  ]).parameterMap({
    position: ({ item }) => geo.param(`${item.id}-position`, item.position),
    rotation: ({ item }) => geo.param(`${item.id}-rotation`, item.rotation),
  })
}

// Street furniture is fixed. A moving car never re-evaluates this graph.
export const street = (() => {
  const dashes = box([0.22, 0.006, 0.024], [0, 0.004, -0.22], 'paint')
    .distribute({
      items: Array.from({ length: 48 }, (_, i) => ({ id: i, ...carPose(i * roadLength / 48) })),
      keyBy: 'id', position: ({ item }) => item.position, rotation: ({ item }) => item.rotation,
    })
  const crossing = box([0.055, 0.008, 0.68], [0, 0.165, 0], 'paint')
    .distribute({ pattern: 'line', start: [-0.22, 0, 0], end: [0.22, 0, 0], count: 5 })
    .distribute({ points: [[-2.35, 0, 2.75], [2.35, 0, 2.75], [-2.35, 0, -2.75], [2.35, 0, -2.75]] })
  const crown = geo.icosphere({ detail: 1, radius: 0.19 }).material('leaf')
  const tree = geo.join([
    box([0.04, 0.52, 0.04], [0, 0.26, 0], 'metal'),
    crown.transform({ translate: [0, 0.58, 0], scale: [1, 1.45, 1] }),
    crown.transform({ translate: [0.09, 0.45, 0], scale: 0.74 }),
  ])
  const avenue = tree.distribute({
    points: [-1, 1].flatMap(side => [-2.64, -1.32, -0.86, 0.84, 1.46, 2.62].map(
      (x): Vector3Like => [x, 0.24, side * 1.95],
    )),
  }).randomize({ seed: 20, scale: [0.72, 1.15] })
  return geo.join([
    box([8.4, 0.12, 7.2], [0, 0.06, 0], 'stone'),
    box([7.8, 0.04, 6.6], [0, 0.14, 0], 'asphalt'),
    box([5.74, 0.08, 4.54], [0, 0.2, 0], 'pavement'),
    box([5.1, 0.025, 0.5], [0, 0.2525, 0], 'garden'),
    tree.distribute({ pattern: 'line', start: [-2.32, 0.25, 0], end: [2.32, 0.25, 0], count: 10 }),
    avenue, dashes, crossing,
  ])
})()

export const cityMaterials = {
  stone: { color: 0xfbf4e8, roughness: 0.68 },
  asphalt: { color: 0x495156, roughness: 1 },
  pavement: { color: 0xd5cdbb, roughness: 0.9 },
  garden: { color: 0x949a63, roughness: 1 },
  leaf: { color: 0x8f9d5f, roughness: 0.94, flatShading: true },
  metal: { color: 0x676563, metalness: 0.45, roughness: 0.48 },
  facade: { color: 0x426277, roughness: 0.24, metalness: 0.3 },
  roof: { color: 0xb9b3a5, roughness: 0.76 },
  window: { color: 0xa2bfc9, roughness: 0.16 },
  car: { color: 0xffffff, roughness: 0.34 },
  lamp: { color: 0xfffbe9, emissive: 0xffddb4, emissiveIntensity: 1.6 },
  rubber: { color: 0x222326, roughness: 1 },
  paint: { color: 0xedece8, roughness: 0.8 },
}
