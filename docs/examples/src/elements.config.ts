import { createElementConfig } from '@vuetrex/vuetrex/compiler'

// Share the tag list with Vite. Keep rendering code out of the build config.
export const sceneElements = createElementConfig(['vx-roof'])
