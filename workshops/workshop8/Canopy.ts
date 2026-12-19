import { BackSide, Color, DoubleSide, Mesh, MeshStandardMaterial, ShaderMaterial, SphereGeometry, Vector2 } from 'three'
import { GroupNode, type MeshNodeStage } from '@/lib-components/index.js'
import { growTree } from './tree.js'

function background() {
  const material = new ShaderMaterial({
    side: BackSide,
    uniforms: {
      shade: { value: new Color(0x39431b) },
      moss: { value: new Color(0x818346) },
      sun: { value: new Color(0xd4ce78) },
    },
    vertexShader: `
      varying vec3 direction;
      void main() {
        direction = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec3 direction;
      uniform vec3 shade, moss, sun;
      void main() {
        vec3 p = normalize(direction);
        float light = .50 + .22*sin(4.*p.x - 3.*p.y)
          + .20*cos(7.*p.y + 2.8*p.x + .7) + .10*sin(12.*p.x + 5.*p.y)
          + .045*cos(23.*p.y - 8.*p.x);
        vec3 c = mix(shade, moss, smoothstep(.12,.65,light));
        c = mix(c, sun, smoothstep(.48,.95,light));
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  return new Mesh(new SphereGeometry(20,48,32), material)
}

export class Canopy extends GroupNode {
  private readonly surfaces
  private readonly wind = { value: new Vector2() }
  private breeze = 0
  private readonly stopInteraction: () => void

  override setStateValue(key: string, value: unknown) {
    if (key === 'breeze') this.breeze = Number(value) || 0
    else super.setStateValue(key, value)
  }

  constructor(stage: MeshNodeStage) {
    super(stage)
    const { wood, leaves } = growTree(8137)
    const materials = [
      new MeshStandardMaterial({ vertexColors: true, roughness: .31, metalness: .18 }),
      new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: .55 }),
    ]
    // Both surfaces sample the same displacement field, including at leaf stems.
    for (const material of materials) {
      material.onBeforeCompile = shader => {
        shader.uniforms.canopyWind = this.wind
        shader.vertexShader = 'uniform vec2 canopyWind;\n' + shader.vertexShader.replace(
          '#include <begin_vertex>', `#include <begin_vertex>
          float flex = smoothstep(0.2, 5.0, length(position.xz - vec2(2.0, 0.0)));
          transformed.xy += canopyWind * flex * (0.8 + 0.2 * sin(position.y));`)
      }
    }
    this.surfaces = [
      new Mesh(wood, materials[0]!),
      new Mesh(leaves, materials[1]!),
      background(),
    ]
    this.group.add(...this.surfaces)
    const stopWind = stage.onEachFrame(time => {
      const t = time * .001
      this.wind.value.set(.14 * Math.sin(t*1.2) + .06 * Math.sin(t*2.3), .07 * Math.sin(t*1.5))
        .multiplyScalar(this.breeze)
    })
    const canvas = stage.renderer.domElement
    const zoom = (event: WheelEvent) => {
      event.preventDefault()
      event.stopImmediatePropagation()
      const units = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientHeight : 1
      const offset = stage.cameraBase.clone().sub(stage.cameraTarget)
      const distance = offset.length()
      const next = Math.min(17, Math.max(1.1, distance * Math.exp(event.deltaY * units * .0015)))
      offset.multiplyScalar(next / distance)
      stage.camera.orbit({
        target: stage.cameraTarget.toArray(), height: stage.cameraTarget.y + offset.y,
        radius: Math.max(.001, Math.hypot(offset.x, offset.z)),
        azimuth: Math.atan2(offset.x, offset.z) * 180 / Math.PI,
      })
    }
    canvas.addEventListener('wheel', zoom, { capture: true, passive: false })
    this.stopInteraction = () => {
      stopWind()
      canvas.removeEventListener('wheel', zoom, true)
    }
  }
  override onRemoved() {
    this.stopInteraction()
    super.onRemoved()
    for (const mesh of this.surfaces) {
      mesh.removeFromParent()
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
  }
}
