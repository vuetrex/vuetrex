import * as THREE from 'three'

export type VxShadowQuality = 'off' | 'low' | 'medium' | 'high'
export interface VxLightingProps {
    keyIntensity?: number
    fillIntensity?: number
    keyColor?: number
    fillColor?: number
    /** Degrees from +Z toward +X. */
    keyAzimuth?: number
    /** Degrees above the ground plane. */
    keyElevation?: number
    shadowRadius?: number
    shadowBias?: number
    shadowQuality?: VxShadowQuality
}
type LightColors = { lightColor1?: number; lightColor2?: number }
const keyDistance = Math.hypot(7, 15, 13)

export function lightingDefaults(colors: LightColors = {}): Required<VxLightingProps> {
    return {
        keyIntensity: 5.5, fillIntensity: 2, shadowQuality: 'medium',
        keyColor: colors.lightColor2 ?? 0xffffff, fillColor: colors.lightColor1 ?? 0xccffff,
        keyAzimuth: THREE.MathUtils.radToDeg(Math.atan2(-7, 13)),
        keyElevation: THREE.MathUtils.radToDeg(Math.asin(15 / keyDistance)),
        shadowRadius: 7, shadowBias: -0.003,
    }
}
const budgets = { off: [512, 16], low: [256, 8], medium: [512, 16], high: [1024, 32] } as const

/** Owns only the stage's live directional rig and its shadow targets. */
export class LiveLighting {
    readonly key: THREE.DirectionalLight
    readonly fill: THREE.DirectionalLight
    private readonly defaults: Required<VxLightingProps>
    private style: Required<VxLightingProps>
    private disposed = false

    constructor(scene: THREE.Scene, colors: LightColors,
        private readonly shadows: boolean, private readonly maxTextureSize: number) {
        this.defaults = lightingDefaults(colors)
        this.style = this.defaults
        this.fill = new THREE.DirectionalLight()
        this.fill.position.set(20, 3, -25)
        this.fill.target.position.set(-5, -0.5, 0)
        this.key = new THREE.DirectionalLight()
        this.key.shadow.camera = new THREE.OrthographicCamera(-8, 8, 8, -8, 0.5, 55)
        scene.add(this.fill, this.key)
        this.apply(this.defaults)
    }

    capture(): Required<VxLightingProps> {
        return { ...this.style, keyIntensity: this.key.intensity, fillIntensity: this.fill.intensity }
    }

    apply(props: VxLightingProps): void {
        const style = { ...this.defaults, ...props }
        for (const name of ['keyIntensity', 'fillIntensity', 'shadowRadius'] as const) {
            if (!Number.isFinite(style[name]) || style[name] < 0) throw new RangeError(`vx-lighting.${name} must be finite and nonnegative`)
        }
        for (const name of ['keyColor', 'fillColor'] as const) {
            if (!Number.isInteger(style[name]) || style[name] < 0 || style[name] > 0xffffff)
                throw new RangeError(`vx-lighting.${name} requires an RGB integer`)
        }
        if (!Number.isFinite(style.keyAzimuth)) throw new RangeError('vx-lighting.keyAzimuth must be finite')
        if (!Number.isFinite(style.keyElevation) || style.keyElevation < 0 || style.keyElevation > 90)
            throw new RangeError('vx-lighting.keyElevation must be between 0 and 90')
        if (!Number.isFinite(style.shadowBias) || Math.abs(style.shadowBias) > 1)
            throw new RangeError('vx-lighting.shadowBias must be between -1 and 1')
        if (!Object.hasOwn(budgets, style.shadowQuality)) throw new TypeError('vx-lighting.shadowQuality must be off, low, medium, or high')
        if (this.disposed) return
        const [resolution, samples] = budgets[style.shadowQuality]
        const size = Math.min(resolution, this.maxTextureSize)
        const shadow = this.key.shadow
        const enabled = this.shadows && style.shadowQuality !== 'off'
        if (!enabled || shadow.mapSize.x !== size || shadow.mapSize.y !== size) this.disposeTargets()
        shadow.mapSize.set(size, size)
        shadow.blurSamples = samples
        shadow.radius = style.shadowRadius
        shadow.bias = style.shadowBias
        shadow.needsUpdate = true
        this.key.position.setFromSphericalCoords(keyDistance, THREE.MathUtils.degToRad(90 - style.keyElevation),
            THREE.MathUtils.degToRad(style.keyAzimuth))
        this.key.color.setHex(style.keyColor)
        this.fill.color.setHex(style.fillColor)
        this.key.castShadow = enabled
        this.key.intensity = style.keyIntensity
        this.fill.intensity = style.fillIntensity
        this.style = style
    }

    private disposeTargets(): void {
        const shadow = this.key.shadow
        shadow.map?.dispose()
        shadow.mapPass?.dispose()
        shadow.map = null
        shadow.mapPass = null
    }

    dispose(): void {
        if (this.disposed) return
        this.disposed = true
        this.disposeTargets()
        this.key.removeFromParent()
        this.fill.removeFromParent()
    }
}
