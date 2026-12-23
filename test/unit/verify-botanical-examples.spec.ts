import { mount } from '@vue/test-utils'
import { nextTick, type Component } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Color, InstancedMesh, Matrix4, type WebGLRenderer } from 'three'
import Scene from '@/lib-components/three/scene.js'
import { VuetrexStage } from '@/lib-components/three/stage.js'
import { Vuetrex } from '@/lib-components/index.js'
import BotanicalScene from '../../docs/examples/src/BotanicalScene.vue'
import InstancesScene from '../../docs/examples/src/InstancesScene.vue'

afterEach(() => vi.restoreAllMocks())

// Keep the real renderer tree, encodings and geometry buffers. Lighting and
// post-processing need a WebGL context and are checked separately in Chromium.
async function render(component: Component) {
  vi.spyOn(Scene.prototype, 'createRenderer').mockImplementation(() => ({
    domElement: document.createElement('canvas'), shadowMap: {},
    capabilities: { maxTextureSize: 2048 }, getPixelRatio: () => 1,
    dispose() {}, forceContextLoss() {},
  } as unknown as WebGLRenderer))
  vi.spyOn(VuetrexStage.prototype, 'createFloor').mockImplementation(() => {})
  vi.spyOn(Scene.prototype, 'start').mockImplementation(() => {})
  const mounts = vi.spyOn(VuetrexStage.prototype, 'mount')
  const wrapper = mount(component)
  await nextTick()
  await nextTick()
  const stage = mounts.mock.contexts[0] as VuetrexStage
  const batch = () => stage.scene.getObjectByProperty('isInstancedMesh', true) as InstancedMesh
  return { wrapper, batch }
}

describe('botanical examples', () => {
  it('retains the leaf batch on a parameter update and rebuilds the population on demand', async () => {
    const { wrapper, batch } = await render(BotanicalScene)
    try {
      const leaves = batch()
      expect(leaves.count).toBe(70)
      const original = leaves.instanceMatrix.array.slice()
      const [length, count] = wrapper.findAll('input')
      await length.setValue('1.2')
      expect(batch()).toBe(leaves)
      expect(batch().instanceMatrix.array).not.toEqual(original)
      await count.setValue('8')
      expect(batch().count).toBe(8)
      expect(wrapper.getComponent(Vuetrex).emitted('scene-error')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
  })

  it('moves two highlighted slots, retains the picked pod through sorting and disposes factory geometry', async () => {
    const { wrapper, batch } = await render(InstancesScene)
    const pods = batch()
    const dispose = vi.spyOn(pods.geometry, 'dispose')
    try {
      expect(pods.count).toBe(5000)
      const transforms = vi.spyOn(pods, 'setMatrixAt')
      const colors = vi.spyOn(pods, 'setColorAt')
      await wrapper.findAll('button')[1].trigger('click')
      expect(wrapper.get('output').text()).toContain('Pod 613 ')
      expect(transforms).toHaveBeenCalledTimes(2)
      expect(colors).toHaveBeenCalledTimes(2)
      const before = new Matrix4()
      const after = new Matrix4()
      const color = new Color()
      pods.getMatrixAt(612, before)
      await wrapper.findAll('button')[0].trigger('click')
      expect(batch()).toBe(pods)
      expect(pods.userData.el.node.instanceHitAt(612).id).toBe('613')
      pods.getMatrixAt(612, after)
      expect(after.equals(before)).toBe(false)
      pods.getColorAt(612, color)
      expect(color.getHex()).toBe(0xff4b15)
      expect(wrapper.getComponent(Vuetrex).emitted('scene-error')).toBeUndefined()
    } finally {
      wrapper.unmount()
    }
    expect(dispose).toHaveBeenCalledOnce()
  })
})
