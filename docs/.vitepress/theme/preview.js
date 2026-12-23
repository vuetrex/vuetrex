import { withBase } from 'vitepress'

export function previewUrl(name) {
  return withBase('/previews/' + name + '.jpg?v=' + __VX_PREVIEWS__[name])
}
