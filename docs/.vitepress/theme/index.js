import DefaultTheme from 'vitepress/theme'
import LiveExample from './LiveExample.vue'
import SceneGallery from './SceneGallery.vue'
import '../styles/styles.css'

export default {
  extends: DefaultTheme,
  enhanceApp({ app }) {
    app.component('LiveExample', LiveExample)
    app.component('SceneGallery', SceneGallery)
  },
}
