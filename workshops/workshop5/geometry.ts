import { geo, type GeometrySource } from '@/lib-components/index.js'

type Point = readonly [number, number, number]
const TAU = Math.PI * 2

export function entranceAmount(progress: number, delay = 0, duration = 1): number {
  const t = Math.max(0, Math.min(1, (progress - delay) / duration))
  return 1 - (1 - t) ** 3
}

function growFrom(source: GeometrySource, key: string, pivot: Point): GeometrySource {
  return source.transform({ pivot,
    scale: geo.param(`${key}:scale`, [1, 1, 1]),
    rotate: geo.param(`${key}:rotation`, [0, 0, 0]),
  })
}

const terminalEntranceScale = ({ index }: { index: number }) => geo.param(`tip-${index}:scale`, 1)

/** Only instance transforms change during the entrance; tube topology stays cached. */
export function cableEntranceParameters(progress: number): Record<string, Point | number> {
  const parameters: Record<string, Point | number> = {}
  for (const [prefix, count, delay] of [['flow', 108, 0.04], ['return', 28, 0.18], ['tendril', 42, 0.25]] as const) {
    for (let i = 0; i < count; i++) {
      const amount = entranceAmount(progress, delay + (i % 13) * 0.012, 0.56)
      const size = Math.max(0.001, amount)
      parameters[`${prefix}-${i}:scale`] = [size, 0.15 + size * 0.85, size]
      parameters[`${prefix}-${i}:rotation`] = [(1 - amount) * 0.15 * Math.sin(i), (1 - amount) * (i % 2 ? 0.45 : -0.45), 0]
      if (prefix === 'tendril') parameters[`tip-${i}:scale`] = entranceAmount(progress, delay + (i % 13) * 0.012 + 0.16, 0.56)
    }
  }
  return parameters
}

export function arc(radius: number, start = 0, end = TAU, y = 0, thickness = 0.009): GeometrySource {
  const steps = Math.max(12, Math.ceil(Math.abs(end - start) * 24))
  return geo.line({
    points: Array.from({ length: steps + 1 }, (_, i): Point => {
      const a = start + (end - start) * i / steps
      return [Math.cos(a) * radius, y, Math.sin(a) * radius]
    }), thickness, tubularSegments: steps, radialSegments: 5,
  })
}

/** A physical dial: shared tick prototypes, concentric engraving, raised indicator. */
export function dial(radius: number, value: number): GeometrySource {
  const ticks = geo.box({ width: 0.012, height: 0.012, depth: radius * 0.085 })
    .distribute({ pattern: 'custom', count: 60, placement(i) {
      const a = i / 60 * TAU
      return { key: `tick-${i}`, position: [Math.sin(a) * radius, 0, Math.cos(a) * radius] as Point,
        rotation: [0, a, 0] as Point, scale: i % 5 === 0 ? 1.5 : 0.7 }
    } }).material('silver')
  return geo.join([
    ticks,
    arc(radius * 0.88).material('graphite'),
    arc(radius * 0.72).material('silver'),
    arc(radius * 0.62).material('graphite'),
    arc(radius * 0.77, -Math.PI / 2, -Math.PI / 2 + TAU * value, 0.035, 0.025).material('porcelain'),
    geo.line({ points: [[0, 0.03, 0], [Math.sin(value * TAU) * radius * 0.5, 0.03, -Math.cos(value * TAU) * radius * 0.5]], thickness: 0.014 }).material('porcelain'),
  ], { key: 'dial' })
}

/** One keyed procedural host for the swept cable field, tendrils and terminal beads. */
export function cableField(): GeometrySource {
  const sources: GeometrySource[] = []
  const tips: { key: string, position: Point }[] = []
  // A horizontal river with three rising fans on the right. Every strand has a stable key.
  for (let i = 0; i < 78; i++) {
    const lane = i / 107
    const fan = i % 3
    const endX = fan === 0 ? 6.35 : fan === 1 ? 7.6 : 3.45
    const endZ = fan === 0 ? -4.05 : fan === 1 ? -3.1 : -0.3
    const points: Point[] = Array.from({ length: 55 }, (_, j) => {
      const t = j / 54
      // Cubic Bezier in XZ, with a slow twist in the shallow Y dimension.
      const u = 1 - t
      const x = u ** 3 * -8.7 + 3 * u * u * t * (-3.2 + lane * 1.8)
        + 3 * u * t * t * (endX + 2.1 - lane * 1.7) + t ** 3 * (endX + (lane - 0.5) * 0.75)
      const z = u ** 3 * (3.6 + lane * 0.45) + 3 * u * u * t * (1.2 + lane * 2.8)
        + 3 * u * t * t * (4.1 + lane * 0.45) + t ** 3 * (endZ + Math.sin(lane * Math.PI) * 0.8 + lane * 0.25)
      const y = 0.57 + Math.sin(t * Math.PI) * (0.17 + lane * 0.32)
        + Math.sin(t * TAU + lane * TAU) * 0.055
      return [x, y, z]
    })
    sources.push(growFrom(geo.line({ key: `flow-${i}`, points, path: 'smooth', thickness: 0.005 + (i % 7) * 0.001,
      tubularSegments: 100, radialSegments: 6 }).material(i % 13 === 0 ? 'graphite' : 'carbon'), `flow-${i}`, points[0]))
  }
  // Shorter counterflows drape over the main river and taper into the footer.
  for (let i = 0; i < 28; i++) {
    const f = i / 27
    sources.push(growFrom(geo.line({ key: `return-${i}`, path: 'smooth', thickness: 0.005 + i % 4 * 0.005,
      points: [[-4.8 + f * 0.45, 0.6, 3.8], [-6.05 + f * 0.18, 0.8, 2.25 + Math.sin(f * Math.PI) * 0.6],
        [-5.25 + f * 0.3, 1.0, 3.25], [-1.8 + f * 0.8, 1.12, 3.5 + f * 0.6],
        [2.8 + f * 1.5, 0.85, 3.45], [6.9 + f * 0.75, 0.58, 4.3 + Math.sin(f * Math.PI) * 0.35]],
      tubularSegments: 90, radialSegments: 6 }).material('carbon'), `return-${i}`, [-4.8 + f * 0.45, 0.6, 3.8]))
  }

  // line-dots
  for (let i = 0; i < 20; i++) {
    const right = i >= 7
    const f = right ? (i - 7) / 27 : i / 13
    const end: Point = right
      ? [1.1 + f * 7.35, 0.59, 1.2 - Math.sin(f * Math.PI) * 0.5 + Math.cos(i * 2.3) * 0.7]
      : [-8.25 + f * 5.1, 0.59, 1.85 + Math.sin(i * 2.7) * 0.75]
    const root: Point = [right ? 0.5 + f * 4 : -6 + f * 2, 0.66, 3.25]
    sources.push(growFrom(geo.line({ key: `tendril-${i}`, points: [root,
      [end[0], 0.68, 2.8], end], path: 'smooth', thickness: 0.009,
      tubularSegments: 28, radialSegments: 5 }).material('carbon'), `tendril-${i}`, root))
    tips.push({ key: `terminal-${i}`, position: end })
  }
  sources.push(geo.icosphere({ radius: 0.065, detail: 3}).distribute({ points: tips })
    .parameterMap({ scale: terminalEntranceScale }).material('carbon'))
  return geo.join(sources, { key: 'cable-field' })
}

/** Shallow printed traces route around the black instrument wells. */
export function boardTraces(): GeometrySource {
  const paths: Point[][] = [
    [[-8.4, 0.48, 3.5], [-8.45, 0.48, -4.4], [-7.8, 0.48, -4.65], [7.9, 0.48, -4.65]],
    [[-7.7, 0.48, -4.35], [-3.7, 0.48, -4.35], [-3.3, 0.48, -3.95], [-3.3, 0.48, 0.9]],
    [[1.1, 0.48, -4.4], [1.3, 0.48, -4.05], [1.3, 0.48, -0.35], [4.9, 0.48, -0.35]],
    [[-8.5, 0.48, 4.7], [-8.5, 0.48, 5.05], [8.5, 0.48, 5.05], [8.5, 0.48, 4.5]],
  ]
  return geo.join(paths.flatMap((points, i) => [0, 0.08].map((offset, j) =>
    geo.line({ key: `trace-${i}-${j}`, points, path: 'smooth', thickness: 0.006, tubularSegments: 90, radialSegments: 4 })
      .transform({ translate: [offset, 0, offset] }).material('trace'))))
}
