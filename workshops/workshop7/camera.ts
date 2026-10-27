import { Box3, MathUtils, PerspectiveCamera, Vector3 } from 'three'
import type { VxCameraOrbit, VxCameraTimeline, VxStage } from '@/lib-components/index.js'
import { cameraFrameForBounds } from '@/lib-components/three/stage.js'

/** Fit the fixed café envelope, never the changing population. */
export function cafeOrbit(bounds: Box3, aspect: number, plan: boolean): VxCameraOrbit {
  // Match the stage's default perspective projection; reuse its corner-based fitter.
  const projection = new PerspectiveCamera(40, aspect, 0.1, 64)
  const direction = plan ? new Vector3(0, 1, .001) : new Vector3(1.15, 1.05, 1.3)
  const frame = cameraFrameForBounds(projection, bounds, direction, .38)
  if (!frame) throw new Error('Cannot frame an empty café asset')
  const offset = frame.position.clone().sub(frame.target)
  return {
    target: frame.target.toArray(),
    height: frame.position.y,
    radius: Math.hypot(offset.x, offset.z),
    azimuth: MathUtils.radToDeg(Math.atan2(offset.x, offset.z)),
  }
}

/** Explicit camera ownership prevents population/batch-bound changes from refitting it. */
export class CafeCamera {
  private readonly bounds: Box3
  private readonly observer: ResizeObserver
  private transition?: VxCameraTimeline
  private plan = false
  private width = 0
  private height = 0

  constructor(private readonly stage: VxStage, bounds: Box3, private readonly viewport: HTMLElement) {
    this.bounds = bounds.clone()
    this.resize()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(viewport)
  }

  view(plan: boolean): void {
    this.plan = plan
    const orbit = cafeOrbit(this.bounds, this.width / this.height, plan)
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1
    // The stage owns the transition; orbit input can interrupt it normally.
    this.transition = this.stage.camera.timeline().to({ height: orbit.height, radius: orbit.radius, azimuth: orbit.azimuth }, { duration, ease: 'sine.inOut' })
  }

  dispose(): void {
    this.observer.disconnect()
    this.transition?.kill()
  }

  private resize(): void {
    const width = Math.max(1, this.viewport.clientWidth)
    const height = Math.max(1, this.viewport.clientHeight)
    if (width === this.width && height === this.height) return
    this.width = width
    this.height = height
    this.stage.camera.orbit(cafeOrbit(this.bounds, width / height, this.plan))
  }
}
