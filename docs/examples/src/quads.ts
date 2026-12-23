import {
  defineGeometry,
  geo,
  type GeometrySource,
} from '@vuetrex/vuetrex'

export interface QuadsParameters {
  size: number
  shrink?: number
  spacing?: number
}

const LEVELS = 5

// Local -Y is attached to the parent; the other five faces grow outward.
const FACE_DIRECTIONS = [
  [0, 1, 0],
  [1, 0, 0],
  [-1, 0, 0],
  [0, 0, 1],
  [0, 0, -1],
] as const

function quad(
  size: number,
  levels: number,
  shrink: number,
  spacing: number,
): GeometrySource {
  const cube = geo.material(
    geo.box({ width: size, height: size, depth: size }),
    'cube',
  )

  if (levels === 1) return cube

  const childSize = size * shrink
  const pipeLength = size * spacing

  const pipe = geo.material(
    geo.transform(geo.line({
      length: pipeLength,
      thickness: size * 0.055,
      radialSegments: 6,
    }), {
      translate: [0, size / 2, 0],
    }),
    'pipe',
  )

  // Construct one arm along +Y.
  const child = geo.transform(
    quad(childSize, levels - 1, shrink, spacing),
    {
      translate: [
        0,
        size / 2 + pipeLength + childSize / 2,
        0,
      ],
    },
  )
  const arm = geo.join([pipe, child])

  // Rotate that complete arm onto each exposed face.
  const arms = geo.distribute(
    arm,
    FACE_DIRECTIONS.map((direction, index) => ({
      key: `face-${index}`,
      position: [0, 0, 0] as const,
      direction,
    })),
  )

  return geo.join([cube, arms])
}

export const quads = defineGeometry<QuadsParameters>(
  'quads',
  parameters => quad(
    parameters.size,
    LEVELS,
    parameters.shrink ?? 0.42,
    parameters.spacing ?? 0.5,
  ),
)
