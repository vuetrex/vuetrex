import * as THREE from 'three'
import type { ParticleBackend, ParticleHit } from '@/lib-components/index.js'
import { Morphogenesis } from './simulation.js'

export interface ObservatoryControl {
  simulation: Morphogenesis
  paused: boolean
  speed: number
  relief: number
  rotation: boolean
  onSample?: (coverage: number, steps: number) => void
}

/** A workshop-local particle backend. One host, stable slots, no per-frame graph rebuild. */
export class ObservatoryBackend implements ParticleBackend {
  readonly object = new THREE.Group()
  readonly particleCount: number
  private readonly scales: THREE.InstancedMesh
  private readonly lights: THREE.InstancedMesh
  private readonly geometry: THREE.BufferGeometry[] = []
  private readonly materials: THREE.Material[] = []
  private readonly centers: THREE.Vector3[] = []
  private readonly normals: THREE.Vector3[] = []
  private readonly orientations: THREE.Quaternion[] = []
  private readonly widths: number[] = []
  private readonly heights: Float32Array
  private readonly velocities: Float32Array
  private readonly spin = new THREE.Quaternion()
  private readonly spinAxis = new THREE.Vector3(0, 1, 0)
  private readonly rotatedNormal = new THREE.Vector3()
  private readonly dummy = new THREE.Object3D()
  private readonly color = new THREE.Color()
  private readonly ivory = new THREE.Color('#adbdca')
  private readonly cyan = new THREE.Color('#28dbd2')
  private readonly violet = new THREE.Color('#9471ec')
  private readonly ember = new THREE.Color('#ff8658')
  private accumulator = 0
  private sampleTime = 0
  private angle = 0
  private disposed = false

  constructor(private readonly control: ObservatoryControl) {
    const { simulation } = control
    this.particleCount = simulation.count
    this.heights = new Float32Array(this.particleCount)
    this.velocities = new Float32Array(this.particleCount)
    this.object.name = 'vx-particle-backend-lacuna'
    const tile = new THREE.BoxGeometry(1, 1, 1)
    const ceramic = new THREE.MeshStandardMaterial({ color: 'white', metalness: 0.58, roughness: 0.29 })
    const light = new THREE.MeshBasicMaterial({ color: 'white', toneMapped: false })
    this.geometry.push(tile)
    this.materials.push(ceramic, light)
    this.scales = new THREE.InstancedMesh(tile, ceramic, this.particleCount)
    this.lights = new THREE.InstancedMesh(tile, light, this.particleCount)
    this.scales.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.lights.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    this.scales.castShadow = true
    this.scales.receiveShadow = true
    // Conservative fixed bounds avoid recomputing the whole simulation on every camera fit.
    this.scales.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 3.7, 0), 8)
    // Raycasting and scene fits must retain room for later growth, not just the
    // instance matrices present when Three.js first computes a bounding box.
    this.scales.boundingBox = new THREE.Box3(new THREE.Vector3(-7.2, 0, -7.2), new THREE.Vector3(7.2, 7.8, 7.2))
    this.scales.boundingSphere.radius = 9.5
    this.lights.boundingBox = this.scales.boundingBox.clone()
    this.lights.boundingSphere = this.scales.boundingSphere.clone()
    this.object.add(this.scales, this.lights)
    const frame = new THREE.Matrix4()
    for (let y = 0; y < simulation.height; y++) for (let x = 0; x < simulation.width; x++) {
      const u = x / simulation.width * Math.PI * 2
      const v = y / simulation.height * Math.PI * 2
      const center = surface(u, v)
      const tangent = surface(u + 0.001, v).sub(center).normalize()
      const across = surface(u, v + 0.001).sub(center).normalize()
      const normal = across.clone().cross(tangent).normalize()
      const z = tangent.clone().cross(normal).normalize()
      frame.makeBasis(tangent, normal, z)
      this.centers.push(center)
      this.normals.push(normal)
      this.orientations.push(new THREE.Quaternion().setFromRotationMatrix(frame))
      this.widths.push(surface(u + Math.PI * 2 / simulation.width, v).distanceTo(center) * 0.87)
    }
    // Etched reference circles and tick marks: the specimen appears suspended in an instrument.
    for (const radius of [6.1, 6.3, 7.1]) {
      const points = Array.from({ length: 241 }, (_, i) => {
        const t = i / 240 * Math.PI * 2
        return new THREE.Vector3(Math.cos(t) * radius, 0.07, Math.sin(t) * radius)
      })
      const geometry = new THREE.BufferGeometry().setFromPoints(points)
      const material = new THREE.LineBasicMaterial({ color: '#43606d', transparent: true, opacity: radius === 6.3 ? 0.45 : 0.22 })
      this.geometry.push(geometry); this.materials.push(material)
      this.object.add(new THREE.Line(geometry, material))
    }
    const ticks: THREE.Vector3[] = []
    for (let i = 0; i < 120; i++) {
      const t = i / 120 * Math.PI * 2, r = i % 10 === 0 ? 6.7 : 6.43
      ticks.push(new THREE.Vector3(Math.cos(t) * 6.3, 0.075, Math.sin(t) * 6.3), new THREE.Vector3(Math.cos(t) * r, 0.075, Math.sin(t) * r))
    }
    const tickGeometry = new THREE.BufferGeometry().setFromPoints(ticks)
    const tickMaterial = new THREE.LineBasicMaterial({ color: '#6e999e', transparent: true, opacity: 0.5 })
    this.geometry.push(tickGeometry); this.materials.push(tickMaterial)
    this.object.add(new THREE.LineSegments(tickGeometry, tickMaterial))
    // A quiet central reference spindle, visible through the hollow body.
    const spindleGeometry = new THREE.CylinderGeometry(0.025, 0.025, 5, 8)
    const spindleMaterial = new THREE.MeshBasicMaterial({ color: '#58c0c1', transparent: true, opacity: 0.42 })
    this.geometry.push(spindleGeometry); this.materials.push(spindleMaterial)
    const spindle = new THREE.Mesh(spindleGeometry, spindleMaterial)
    spindle.position.y = 2.5
    this.object.add(spindle)
    // Start with established chemistry; opening the page never shows a blank specimen.
    simulation.step(160)
    this.writeInstances(0.04)
  }

  update(_time: number, delta: number) {
    if (this.disposed) return
    if (this.control.paused) { this.writeInstances(0); return }
    const dt = Math.min(delta, 0.08)
    this.accumulator = Math.min(this.accumulator + dt * 90 * this.control.speed, 24)
    const steps = Math.floor(this.accumulator)
    if (steps) { this.control.simulation.step(steps); this.accumulator -= steps }
    if (this.control.rotation) this.angle += dt * 0.055
    this.writeInstances(dt)
    this.sampleTime += dt
    if (this.sampleTime > 0.3) {
      this.sampleTime = 0
      this.control.onSample?.(this.control.simulation.coverage, this.control.simulation.steps)
    }
  }

  private writeInstances(dt: number) {
    const { simulation, relief } = this.control
    const { dummy } = this
    // Rotate stable instance slots, leaving the conservative batch bounds in a
    // fixed frame. Rotating a large bounding box inflates later camera fits.
    this.spin.setFromAxisAngle(this.spinAxis, this.angle)
    for (let i = 0; i < this.particleCount; i++) {
      // Avoid clipping the active chemical range into one uniform bright color.
      const chemical = 1 - Math.exp(-simulation.b[i]! * 3.2)
      const pulse = simulation.excitation[i]!
      const memory = 1 - Math.exp(-simulation.memory[i]! * 3)
      // Damped springs turn chemical concentration into mechanical displacement.
      const target = Math.min(3, (chemical * 0.75 + memory * 1.2 + pulse * 0.95) * relief)
      this.velocities[i] += ((target - this.heights[i]!) * 32 - this.velocities[i]! * 10) * dt
      this.heights[i] += this.velocities[i]! * dt
      const h = this.heights[i]!
      this.rotatedNormal.copy(this.normals[i]!).applyQuaternion(this.spin)
      dummy.position.copy(this.centers[i]!).applyQuaternion(this.spin).addScaledVector(this.rotatedNormal, h * 0.58)
      dummy.quaternion.copy(this.orientations[i]!).premultiply(this.spin)
      dummy.rotateZ(h * 0.55 + pulse * 0.25)
      dummy.scale.set(this.widths[i]! * (1 - pulse * 0.16), 0.065 + h * 0.24, 0.23 * (1 - memory * 0.35))
      dummy.updateMatrix()
      this.scales.setMatrixAt(i, dummy.matrix)
      this.color.copy(this.ivory).lerp(this.cyan, chemical * 0.8).lerp(this.violet, memory * 0.8).lerp(this.ember, pulse * 0.9)
      this.scales.setColorAt(i, this.color)
      dummy.position.addScaledVector(this.rotatedNormal, 0.052 + h * 0.13)
      dummy.scale.set(this.widths[i]! * 0.76, 0.012, 0.018)
      dummy.updateMatrix()
      this.lights.setMatrixAt(i, dummy.matrix)
      this.color.copy(this.cyan).lerp(this.violet, memory * 0.85).lerp(this.ember, pulse).multiplyScalar(0.12 + chemical * 0.65 + pulse * 2.4)
      this.lights.setColorAt(i, this.color)
    }
    this.scales.instanceMatrix.needsUpdate = true
    this.lights.instanceMatrix.needsUpdate = true
    if (this.scales.instanceColor) this.scales.instanceColor.needsUpdate = true
    if (this.lights.instanceColor) this.lights.instanceColor.needsUpdate = true
  }

  localBounds(target = new THREE.Box3()) {
    return target.set(new THREE.Vector3(-7.2, 0, -7.2), new THREE.Vector3(7.2, 7.8, 7.2))
  }

  particleHitAt(index: number, object?: THREE.Object3D): ParticleHit | undefined {
    if (object !== this.scales && object !== this.lights || index < 0 || index >= this.particleCount) return undefined
    return { id: `scale-${index}`, particleIndex: index, item: { x: index % this.control.simulation.width, y: Math.floor(index / this.control.simulation.width) } }
  }

  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.scales.dispose(); this.lights.dispose()
    for (const geometry of this.geometry) geometry.dispose()
    for (const material of this.materials) material.dispose()
    this.object.clear()
  }
}

/** A three-lobed toroidal shell, with a slowly twisting elliptical cross-section. */
function surface(u: number, v: number) {
  const twist = v + u * 2
  const radius = 3.8 + 0.55 * Math.cos(u * 3)
  const tube = 1.05 * Math.cos(twist)
  return new THREE.Vector3((radius + tube) * Math.cos(u), 3.65 + 0.72 * Math.sin(u * 3) + 1.35 * Math.sin(twist), (radius + tube) * Math.sin(u))
}
