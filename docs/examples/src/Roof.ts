import { MeshNode, type MeshNodeStage, type VxMeshProps, type VxMouseEvent } from '@vuetrex/vuetrex'
import { ExtrudeGeometry, Mesh, Shape, Vector3 } from 'three'
import type { DefineComponent } from 'vue'
import { sceneElements } from './elements.config.js'

export class Roof extends MeshNode {
  protected override readonly supportsDepth = true
  constructor(stage: MeshNodeStage) { super(stage) }

  override modelGen() {
    return (height: number, size: number) => {
      // Draw a gable with an off-centre ridge and a narrow fascia.
      const profile = new Shape()
      profile.moveTo(0, 0)
      profile.lineTo(1, 0)
      profile.lineTo(1, 0.08)
      profile.lineTo(0.35, 1)
      profile.lineTo(0, 0.08)
      profile.closePath()
      const geometry = new ExtrudeGeometry(profile, {
        depth: 1, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2,
      }).center()

      // Include the bevel in the footprint. MeshNode supplies the Y offset.
      geometry.computeBoundingBox()
      const extent = geometry.boundingBox!.getSize(new Vector3())
      const scale = this.getScale()
      const depth = this.state.depth > 0 ? this.state.depth : size
      geometry.scale(size * scale / extent.x, height / extent.y, depth * scale / extent.z)
      return new Mesh(geometry, this.material)
    }
  }
}

export const elements = sceneElements.defineElements({ 'vx-roof': Roof })

// Custom tags need their own template types when strictTemplates is enabled.
declare module 'vue' {
  interface GlobalComponents {
    'vx-roof': DefineComponent<VxMeshProps & { onClick?: (event: VxMouseEvent) => void }>
  }
}
