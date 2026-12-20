import type { VxLightingProps } from '../three/lighting/LiveLighting.js'
import type { VxEnvironmentProps, VxFloorProps } from './declarations.js'
import type { VxComposerOptions } from './composer-api.js'

export interface VxStudioLook {
    lighting: Required<VxLightingProps>
    environment: Required<Pick<VxEnvironmentProps, 'preset' | 'rotation' | 'intensity'>>
    floor: Required<Omit<VxFloorProps, 'fadeStart' | 'fadeEnd'>>
    composer: VxComposerOptions
}

/** Independent, editable declaration props for a tabletop scene in Vuetrex units. */
export function studioLook(finish: 'graphite' | 'porcelain' = 'graphite'): VxStudioLook {
    const dark = finish === 'graphite'
    return {
        lighting: {
            keyIntensity: dark ? 4.05 : 3.25, fillIntensity: dark ? 0.78 : 0.68,
            keyColor: 0xfffaf5, fillColor: 0xd5e5ff,
            keyAzimuth: -48, keyElevation: dark ? 42 : 51,
            shadowQuality: 'high', shadowRadius: dark ? 6 : 10, shadowBias: -0.00045,
        },
        environment: {
            preset: 'softbox', rotation: dark ? -0.18 : -0.31, intensity: dark ? 0.49 : 0.44,
        },
        floor: {
            finish: dark ? 'mirror' : 'matte', color: dark ? 0x414244 : 0xffffff,
            reflection: dark ? 0.48 : 0, grid: dark, captions: false,
        },
        composer: {
            preset: 'studio', quality: 'high', maxPixelRatio: 2,
            output: { toneMapping: dark ? 'aces' : 'neutral', exposure: dark ? 0.85 : 1.05 },
            ambientOcclusion: { intensity: dark ? 0.82 : 0.8, radius: 0.65, power: 2.4 },
            grading: { contrast: dark ? 1.035 : 1.015, saturation: 0.96 },
            vignette: { strength: dark ? 0.16 : 0.05, offset: 0.48 },
        },
    }
}
