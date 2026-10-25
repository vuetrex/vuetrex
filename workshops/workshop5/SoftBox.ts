import { ExtrudeGeometry, Mesh, Shape } from 'three'
import { MeshNode, type MeshNodeStage } from '@/lib-components/index.js'

/** Workshop-local fixed casing. MeshNode owns all generated GPU resources. */
export class SoftBox extends MeshNode {
  protected override readonly supportsDepth = true
  constructor(stage: MeshNodeStage) { super(stage) }

  modelGen() {
    const depth = this.state.depth
    return (height: number, size: number) => {
      const w = size * this.getScale(), d = (depth || size) * this.getScale()
      const bevel = Math.min(0.025, height / 4)
      const x = w / 2 - bevel, z = d / 2 - bevel
      const r = Math.min(w * 0.065, d * 0.12, 0.45)
      const s = new Shape()
      s.moveTo(-x + r, -z)
      s.lineTo(x - r, -z); s.quadraticCurveTo(x, -z, x, -z + r)
      s.lineTo(x, z - r); s.quadraticCurveTo(x, z, x - r, z)
      s.lineTo(-x + r, z); s.quadraticCurveTo(-x, z, -x, z - r)
      s.lineTo(-x, -z + r); s.quadraticCurveTo(-x, -z, -x + r, -z)
      const geometry = new ExtrudeGeometry(s, {
        depth: height - bevel * 2, bevelEnabled: true, bevelSize: bevel,
        bevelThickness: bevel, bevelSegments: 3, curveSegments: 12, steps: 1,
      })
      geometry.rotateX(-Math.PI / 2)
      geometry.center()
      const mesh = new Mesh(geometry, this.material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      return mesh
    }
  }
}
