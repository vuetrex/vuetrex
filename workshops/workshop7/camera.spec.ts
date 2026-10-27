import { afterEach, describe, expect, it, vi } from 'vitest'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { VxCameraController, type VxCameraOrbit } from '@/lib-components/three/cameraController.js'
import { VuetrexStage } from '@/lib-components/three/stage.js'
import { CafeCamera, cafeOrbit } from './camera.js'
import { CafeSimulation } from './simulation.js'

const bounds = new Box3(new Vector3(-4.15, -.13, -4.11), new Vector3(2.26, 4, 4))
afterEach(() => vi.unstubAllGlobals())

function fixture() {
  let resize = () => {}
  const disconnect = vi.fn()
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: () => void) { resize = callback }
    observe() {}
    disconnect = disconnect
  })
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  const frames = new Set<(time: number) => void>()
  let pose: VxCameraOrbit = { target: [0, 0, 0], height: 10, radius: 15, azimuth: 0 }
  const apply = vi.fn((next: VxCameraOrbit) => { pose = { ...next, target: [...next.target] } })
  const camera = new VxCameraController({
    now: () => 0, read: () => pose, apply,
    onFrame: callback => { frames.add(callback); return () => { frames.delete(callback) } },
  })
  const stage = Object.create(VuetrexStage.prototype) as VuetrexStage
  const refit = vi.fn()
  Object.assign(stage, { camera, activeCameraTarget: 'scene', destroyed: false, refitQueued: false,
    caps: { updateFn() {} }, refreshDiagnostics() {}, refitContent: refit })
  const viewport = { clientWidth: 900, clientHeight: 700 } as HTMLElement
  return { stage, camera, viewport, apply, refit, disconnect, frames,
    resize: () => resize(), pose: () => pose }
}

describe('café camera', () => {
  it.each([.5, 1.5, 2.5])('fits the static café in both views at aspect %s', aspect => {
    for (const plan of [false, true]) {
      const orbit = cafeOrbit(bounds, aspect, plan)
      const camera = new PerspectiveCamera(40, aspect, .1, 100)
      const heading = orbit.azimuth * Math.PI / 180
      camera.position.set(orbit.target[0] + orbit.radius * Math.sin(heading), orbit.height,
        orbit.target[2] + orbit.radius * Math.cos(heading))
      camera.lookAt(new Vector3(...orbit.target)); camera.updateMatrixWorld(true)
      for (const x of [bounds.min.x, bounds.max.x]) for (const y of [bounds.min.y, bounds.max.y]) for (const z of [bounds.min.z, bounds.max.z]) {
        const point = new Vector3(x, y, z).project(camera)
        expect(Math.abs(point.x)).toBeLessThan(1)
        expect(Math.abs(point.y)).toBeLessThan(1)
      }
    }
  })

  it('keeps the camera unchanged through arrivals, batch-bound updates and reset', () => {
    const f = fixture(), controller = new CafeCamera(f.stage, bounds, f.viewport)
    const initial = f.pose()
    let simulation = new CafeSimulation()
    const queued: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { queued.push(callback); return 1 })
    for (let i = 0; i < 12; i++) {
      simulation.rush(); simulation.step(10)
      f.stage.invalidateContentBounds(); queued.shift()!(0)
      expect(f.pose()).toEqual(initial)
    }
    simulation = new CafeSimulation()
    expect(simulation.time).toBe(0)
    f.stage.invalidateContentBounds(); queued.shift()!(0)
    expect(f.refit).not.toHaveBeenCalled()
    expect(f.apply).toHaveBeenCalledTimes(1)
    controller.dispose(); f.camera.dispose()
  })

  it('retains plan transitions and refits only when the viewport actually changes', () => {
    const f = fixture(), controller = new CafeCamera(f.stage, bounds, f.viewport)
    f.resize()
    expect(f.apply).toHaveBeenCalledTimes(1)
    controller.view(true)
    for (const tick of f.frames) tick(1100)
    expect(f.pose().radius).toBeLessThan(.1)
    expect(f.camera.isExplicit).toBe(true)
    // The observer reads actual dimensions, not population bounds.
    Object.defineProperty(f.viewport, 'clientWidth', { value: 500 })
    f.resize()
    expect(f.pose()).toEqual(cafeOrbit(bounds, 500 / 700, true))
    controller.dispose()
    expect(f.disconnect).toHaveBeenCalledOnce()
    expect(f.frames.size).toBe(0)
    f.camera.dispose()
  })
})
