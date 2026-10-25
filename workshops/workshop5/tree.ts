import { Quaternion, Vector3 } from 'three'
import { defineGeometry, geo, type GeometrySource } from '@/lib-components/index.js'

export interface TreeParameters {
  height: number
  trunkRadius: number
  branchCount: number
  branchLength: number
  forkCount: number
  leafCount: number
  leafSize: number
  spread: number
  seed: number
}

const UP = new Vector3(0, 1, 0)
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5))
// Limbs and petioles share a single tube prototype; only instance transforms vary.
const stemPrototype = geo.line({ length: 1, thickness: 1, radialSegments: 7, tubularSegments: 1 })
const leafPrototype = geo.icosphere({ radius: 1, detail: 1 })
  .transform({ scale: [0.32, 1, 0.055], translate: [0, 1, 0] })

function random(seed: number, channel: number): number {
  let n = Math.imul(seed ^ Math.imul(channel + 1, 0x9e3779b9), 0x85ebca6b)
  n = Math.imul(n ^ n >>> 16, 0xc2b2ae35)
  return ((n ^ n >>> 13) >>> 0) / 4294967296
}

function segment(a: Vector3, b: Vector3, radius: number): GeometrySource {
  const delta = b.clone().sub(a)
  return stemPrototype.transform({ translate: a,
    rotate: new Quaternion().setFromUnitVectors(UP, delta.clone().normalize()),
    scale: [radius, delta.length(), radius],
  }).material('bark')
}

interface Limb { length: number; radius: number; depth: number; seed: number; key: string; vigor: number }

// A rising, gently crooked centerline rather than a straight pole.
function centerline(length: number, bend: number, seed: number) {
  const angle = random(seed, 1) * Math.PI * 2
  return (t: number) => new Vector3(
    Math.cos(angle) * bend * t * t + Math.sin(t * Math.PI * 1.4) * bend * 0.2,
    length * t,
    Math.sin(angle) * bend * t * t + Math.sin(t * Math.PI * 2) * bend * 0.12,
  )
}

function woodyLimb(point: (t: number) => Vector3, radius: number, count: number, key: string) {
  return geo.join(Array.from({ length: count }, (_, i) =>
    // Short, overlapping sections taper toward the tip and hide seams at bends.
    segment(point(i / count), point(Math.min(1, (i + 1.025) / count)), radius * (1 - i / count * 0.78)),
  ), { key }).named('wood')
}

function foliage(p: TreeParameters, limb: Limb, point: (t: number) => Vector3): GeometrySource {
  const leaves: GeometrySource[] = []
  for (let i = 0; i < p.leafCount; i++) {
    const t = 0.2 + (i + 0.4 + random(limb.seed, 20 + i) * 0.2) / Math.max(1, p.leafCount) * 0.72
    const angle = i * GOLDEN_ANGLE + random(limb.seed, 2) * Math.PI * 2
    const attachment = point(t)
    const direction = new Vector3(Math.cos(angle), 0.25 + random(limb.seed, 40 + i) * 0.55, Math.sin(angle)).normalize()
    // Younger leaves near the tip are smaller, as are leaves on weaker outer twigs.
    const size = p.leafSize * limb.vigor * (1 - t * 0.68) * (0.92 + random(limb.seed, 60) * 0.16)
    const petioleTip = attachment.clone().addScaledVector(direction, size * 0.32)
    const orientation = new Quaternion().setFromUnitVectors(UP, direction)
      .multiply(new Quaternion().setFromAxisAngle(UP, (random(limb.seed, 80 + i) - 0.5) * 1.2))
    leaves.push(segment(attachment, petioleTip, Math.max(0.00035, limb.radius * 0.22)))
    leaves.push(leafPrototype.transform({ translate: petioleTip, rotate: orientation, scale: size })
      .material('foliage').named('leaves').named(`${limb.key}-leaf-${i}`))
  }
  leaves.push(leafPrototype.transform({ translate: point(0.97), scale: p.leafSize * limb.vigor * 0.16 })
    .material('foliage').named('buds'))
  return geo.join(leaves, { key: `${limb.key}-foliage` })
}

function branch(p: TreeParameters, limb: Limb): GeometrySource {
  const point = centerline(limb.length, limb.length * (0.07 + random(limb.seed, 3) * 0.12), limb.seed)
  const parts = [woodyLimb(point, limb.radius, 5, limb.key)]
  if (limb.depth === 0) parts.push(foliage(p, limb, point))
  else {
    for (let i = 0; i < p.forkCount; i++) {
      const t = 0.42 + (i + 0.5) / Math.max(1, p.forkCount) * 0.43
      const seed = limb.seed * 17 + i * 101 + 31
      const angle = i * GOLDEN_ANGLE + random(limb.seed, 4) * Math.PI * 2
      const spread = p.spread * (0.65 + random(seed, 5) * 0.35)
      const direction = new Vector3(Math.cos(angle) * spread, 0.6 + t * 0.7, Math.sin(angle) * spread).normalize()
      const child = branch(p, {
        length: limb.length * (0.54 + random(seed, 6) * 0.18) * (1 - (t - 0.5) * 0.28),
        radius: limb.radius * 0.49, depth: limb.depth - 1, seed,
        key: `${limb.key}-${i}`, vigor: limb.vigor * 0.91,
      })
      parts.push(child.transform({ translate: point(t), rotate: new Quaternion().setFromUnitVectors(UP, direction) }))
    }
    // Keep small leaf clusters on the leader tips, leaving the branch interiors open.
    parts.push(foliage({ ...p, leafCount: Math.max(2, Math.floor(p.leafCount / 3)), leafSize: p.leafSize * 0.68 },
      { ...limb, key: `${limb.key}-leader`, vigor: limb.vigor * 0.72 }, t => point(0.72 + t * 0.28)))
  }
  return geo.join(parts, { key: `${limb.key}-assembly` })
}

export const tree2 = defineGeometry<TreeParameters>('workshop5.tree2', p => {
  const trunk = centerline(p.height, p.height * 0.055, p.seed)
  const parts = [woodyLimb(trunk, p.trunkRadius, 10, 'trunk')]
  // Broad lower limbs and shorter, more upright upper limbs form a rounded crown.
  for (let i = 0; i < p.branchCount; i++) {
    const unit = (i + 0.5) / Math.max(1, p.branchCount)
    const t = 0.28 + unit * 0.63
    const seed = p.seed * 131 + i * 97
    const angle = i * GOLDEN_ANGLE + random(seed, 7) * 0.42
    const lateral = p.spread * (1.2 - unit * 0.55)
    const direction = new Vector3(Math.cos(angle) * lateral, 0.35 + unit * 0.95, Math.sin(angle) * lateral).normalize()
    parts.push(branch(p, {
      length: p.branchLength * 0.9 * (0.65 + Math.sin(unit * Math.PI) * 0.42) * (0.88 + random(seed, 8) * 0.22),
      radius: p.trunkRadius * (0.48 - unit * 0.25), depth: 3,
      seed, key: `branch-${i}`, vigor: 1 - unit * 0.28,
    }).transform({ translate: trunk(t), rotate: new Quaternion().setFromUnitVectors(UP, direction) }))
  }
  // Small buttress roots ground the miniature without a cylindrical pedestal.
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2
    parts.push(segment(new Vector3(Math.cos(a) * p.trunkRadius * 2.2, 0, Math.sin(a) * p.trunkRadius * 2.2),
      trunk(0.12), p.trunkRadius * 0.46))
  }
  return geo.join(parts, { key: 'complete-tree2' })
})
