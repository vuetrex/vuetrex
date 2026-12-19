import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Vector3 } from 'three'

const TAU = Math.PI * 2
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

class Surface {
  positions: number[] = []
  colors: number[] = []
  indices: number[] = []

  vertex(point: Vector3, tint: Color) {
    const index = this.positions.length / 3
    this.positions.push(point.x, point.y, point.z)
    this.colors.push(tint.r, tint.g, tint.b)
    return index
  }

  finish() {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeVertexNormals()
    return geometry
  }
}

interface EndRing {
  start: number
  sides: number
  tangent: Vector3
}

export function growTree(seed: number) {
  let state = seed >>> 0
  function random() {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  const range = (a: number, b: number) => a + random() * (b - a)
  const wood = new Surface()
  const leaves = new Surface()

  // Parallel-transport frames keep longitudinal flutes continuous through bends.
  function strand(curve: CatmullRomCurve3, radius: number, depth: number, parent?: EndRing, continues = false) {
    const steps = depth < 3 ? 30 : depth < 6 ? 15 : 9
    const sides = depth < 4 ? 9 : 5
    const frames = curve.computeFrenetFrames(steps, false)
    const tint = new Color().lerpColors(new Color(0x3f4022), new Color(0x89844a), random())
    const phase = range(0, TAU)
    // The leader starts on the exact last ring of its parent. Rotate its
    // transported frame to keep the seam on the same side of the branch.
    let twist = 0
    if (parent) {
      const seam = new Vector3().fromArray(wood.positions, parent.start * 3).sub(curve.getPoint(0))
      twist = Math.atan2(seam.dot(frames.binormals[0]!), seam.dot(frames.normals[0]!))
    }
    let previous = parent
    for (let i = parent ? 1 : 0; i <= steps; i++) {
      const t = i / steps
      const center = curve.getPointAt(t)
      const endScale = continues ? .68 : depth === 0 ? .28 : .015
      const baseScale = !parent && depth > 0 && i === 0 ? .18 : 1
      const r = radius * baseScale * (1 - t * (1 - endScale))
      const ringStart = wood.positions.length / 3
      for (let j = 0; j < sides; j++) {
        const a = twist + j / sides * TAU
        const ridge = Math.cos(3 * a + phase + 4 * t)
        const distance = r * (1 + .13 * ridge)
        wood.vertex(center.clone().addScaledVector(frames.normals[i]!, distance * Math.cos(a))
          .addScaledVector(frames.binormals[i]!, distance * Math.sin(a)), tint.clone().multiplyScalar(.86 + .19 * ridge))
      }
      if (previous) {
        // Join rings even where the radial detail drops from nine sides to five.
        let a = 0, b = 0
        while (a < previous.sides || b < sides) {
          const lower = previous.start + a % previous.sides
          const upper = ringStart + b % sides
          if ((a + 1) * sides <= (b + 1) * previous.sides) {
            wood.indices.push(lower, previous.start + (++a % previous.sides), upper)
          } else {
            wood.indices.push(lower, ringStart + (++b % sides), upper)
          }
        }
      }
      previous = { start: ringStart, sides, tangent: frames.tangents[i]! }
    }
    return previous!
  }

  // A second strand winds away from the leader and meets it at the fork.
  // Its changing silhouette is visible even where the two stems overlap.
  function windAround(curve: CatmullRomCurve3, radius: number, depth: number) {
    const frames = curve.computeFrenetFrames(18, false)
    const knots = frames.normals.map((normal, i) => {
      const t = i / 18
      const angle = t * TAU * 1.55
      const offset = radius * (1.1 + 1.9*Math.sin(Math.PI*t)) * Math.sin(Math.PI*t)
      return curve.getPointAt(t).addScaledVector(normal, offset*Math.sin(angle))
        .addScaledVector(frames.binormals[i]!, offset*Math.cos(angle))
    })
    strand(new CatmullRomCurve3(knots), radius*.43, depth)
  }

  // Two folded blade halves meet at a pale midrib. The petiole is part of the twig.
  function leaf(base: Vector3, tangent: Vector3) {
    const axis = tangent.clone().add(v(range(-.8,.8), range(-.6,.6), range(-.3,.3))).normalize()
    const side = new Vector3().crossVectors(axis, v(range(-.6,.6), range(-.6,.6), 1)).normalize()
    const normal = new Vector3().crossVectors(side, axis)
    const length = range(.15, .34)
    const tint = new Color(0x6e8456).multiplyScalar(range(.9, 1.1))
    const start = leaves.positions.length / 3
    for (let i = 0; i <= 8; i++) {
      const t = i / 8
      const width = Math.pow(Math.sin(Math.PI * t), .87) * length * (.27 - .09*t)
      const center = base.clone().addScaledVector(axis, length*t).addScaledVector(normal, length*.13*t*t)
      for (const lateral of [-1, -.035, .035, 1]) {
        const midrib = Math.abs(lateral) < .1
        leaves.vertex(center.clone().addScaledVector(side, width*lateral)
          .addScaledVector(normal, midrib ? width*.3 : 0), tint.clone().multiplyScalar(midrib ? 1.38 : lateral < 0 ? .72 : 1))
      }
      if (i === 8) continue
      for (let j = 0; j < 3; j++) {
        const p = start + i*4+j
        leaves.indices.push(p,p+1,p+4,p+1,p+5,p+4)
      }
    }
  }

  function twig(base: Vector3, heading: Vector3, length: number, radius: number, depth: number, parent?: EndRing) {
    const axis = heading.clone().normalize()
    const side = new Vector3().crossVectors(axis, v(0,0,1)).normalize()
    const back = new Vector3().crossVectors(axis, side)
    const phase = range(0, TAU), turn = range(3.4, 6.4), bend = range(.10,.23)
    const knots = Array.from({length: 7}, (_, i) => {
      const t = i / 6
      return base.clone().addScaledVector(axis, t*length)
        .addScaledVector(side, (Math.sin(phase+t*turn)-Math.sin(phase))*length*bend)
        .addScaledVector(back, (Math.cos(phase+t*turn)-Math.cos(phase))*length*bend*.8)
    })
    if (parent) {
      // Ease out along the incoming tangent before taking the new heading.
      knots.splice(1, 0, base.clone().addScaledVector(parent.tangent, length*.07))
    }
    const curve = new CatmullRomCurve3(knots)
    const end = strand(curve, radius, depth, parent, depth < 8)
    if (depth <= 3) windAround(curve, radius, depth)
    if (depth === 8) {
      if (random() < .032) leaf(knots[knots.length-1]!, curve.getTangent(1))
      return
    }
    // A strong leader and a weaker side shoot emerge near the same knuckle.
    const polarity = random() < .5 ? -1 : 1
    for (let i = 0; i < 2; i++) {
      const t = i === 0 ? 1 : range(.60,.98)
      const child = axis.clone().lerp(curve.getTangent(t), .38)
        .addScaledVector(side, polarity * (i === 0 ? range(.18,.55) : range(-1.7,-.8)))
        .addScaledVector(back, range(-.75,.75)).normalize()
      twig(curve.getPoint(t), child, length * (i === 0 ? range(.68,.84) : range(.51,.72)),
        radius*(i === 0 ? .68 : .53), depth+1, i === 0 ? end : undefined)
    }
  }

  // The crop follows the crown from below. Side leaders cross the frame at
  // different depths, leaving windows of open space between their sprays.
  const spine = new CatmullRomCurve3([
    v(4.8,-6,-.6), v(2.1,-3.4,.3), v(2.5,-1.6,-.35), v(1.8,.1,.25),
    v(2.45,1.7,-.5), v(1.15,3.4,.15), v(2.1,5.2,-.6),
  ])
  strand(spine,.078,0)
  for (let i = 0; i < 11; i++) {
    const t = .1 + i*.081
    const left = i%3 !== 1
    twig(spine.getPoint(t), v(left ? -1 : 1, range(-.72,.92), range(-.65,.65)),
      range(1.35,2.45), range(.034,.058), 1)
  }
  windAround(spine, .078, 0)
  for (let i = 0; i < 12; i++) {
    const t = .16 + i*.059
    // Short shoots break up the open spaces underneath the large scaffolds.
    twig(spine.getPoint(t), v(range(-1,.9), i%2 ? -.95 : .8, range(-1.6,1.2)),
      range(.68,1.3), range(.016,.032), 3)
  }
  return { wood: wood.finish(), leaves: leaves.finish() }
}
