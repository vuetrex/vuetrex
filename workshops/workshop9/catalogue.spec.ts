import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, expect, it, vi } from 'vitest'
import { Box3, Color, InstancedMesh, Matrix4, Points, type WebGLRenderer } from 'three'
import Scene from '@/lib-components/three/scene.js'
import { VuetrexStage } from '@/lib-components/three/stage.js'
import { Vuetrex } from '@/lib-components/index.js'
import App from './App.vue'

afterEach(() => {
  vi.restoreAllMocks()
  location.hash = ''
})

it('switches live studies and reconciles changes on one stage', async () => {
  // Exercise the actual renderer tree, graphs, routing and camera without a GPU.
  vi.spyOn(Scene.prototype, 'createRenderer').mockImplementation(() => ({
    domElement: document.createElement('canvas'), shadowMap: {},
    capabilities: { maxTextureSize: 2048 }, getPixelRatio: () => 1,
    dispose() {}, forceContextLoss() {},
  } as unknown as WebGLRenderer))
  vi.spyOn(VuetrexStage.prototype, 'createFloor').mockImplementation(() => {})
  vi.spyOn(Scene.prototype, 'start').mockImplementation(() => {})
  const mounts = vi.spyOn(VuetrexStage.prototype, 'mount')
  const wrapper = mount(App)
  try {
    await nextTick()
    await nextTick()
    const vx = wrapper.getComponent(Vuetrex)
    const stage = mounts.mock.contexts[0] as VuetrexStage
    const batches = () => {
      const result: InstancedMesh[] = []
      stage.scene.traverse(obj => { if (obj instanceof InstancedMesh) result.push(obj) })
      return result
    }
    async function navigate(id: string) {
      location.hash = id
      window.dispatchEvent(new Event('hashchange'))
      await nextTick()
      await nextTick()
      expect(wrapper.get('nav a[aria-current]').attributes('href')).toBe('#' + id)
      expect(wrapper.get('pre').text()).toContain('<template>')
      stage.scene.updateMatrixWorld(true)
      expect(new Box3().setFromObject(stage.scene).min.y).toBeGreaterThanOrEqual(0)
      expect(vx.emitted('scene-error')).toBeUndefined()
    }
    const [fin] = batches()
    expect(batches().map(m => m.count)).toEqual([112, 112, 112])
    const original = fin.instanceMatrix.array.slice()
    await wrapper.get('input').setValue('67')
    expect(batches()[0]).toBe(fin)
    expect(fin.instanceMatrix.array).not.toEqual(original)
    await navigate('placements')
    expect(batches()).toHaveLength(24)
    const widths: number[] = []
    for (const button of wrapper.findAll('.options button')) {
      await button.trigger('click')
      const bounds = new Box3().setFromObject(stage.scene)
      widths.push(bounds.max.x - bounds.min.x)
    }
    expect(new Set(widths).size).toBe(3)
    await navigate('ports')
    expect(stage.connections.list().filter(edge => edge.resolved)).toHaveLength(9)
    const fromY = () => stage.connections.list()[0].resolved!.runs[0].points[0][1]
    const y = fromY()
    await wrapper.get('input').setValue('260')
    expect(fromY()).toBeCloseTo(y + 1)
    await navigate('instances')
    const [cells] = batches()
    expect(cells.count).toBe(625)
    const before = new Matrix4(), after = new Matrix4()
    const color = new Color()
    const colors = vi.spyOn(cells, 'setColorAt')
    const transforms = vi.spyOn(cells, 'setMatrixAt')
    cells.getMatrixAt(25, before)
    cells.dispatchEvent({ type: 'click', originalEvent: { vxInstance: cells.userData.el.node.instanceHitAt(25) } } as any)
    await nextTick()
    expect(colors).toHaveBeenCalledTimes(2)
    expect(transforms).not.toHaveBeenCalled()
    cells.getColorAt(313, color)
    expect(color.getHex()).not.toBe(0xff591f)
    cells.getColorAt(25, color)
    expect(color.getHex()).toBe(0xff591f)
    expect(wrapper.get('.reading').text()).toContain('cell-26 ')
    await wrapper.findAll('.options button')[1].trigger('click')
    expect(batches()[0]).toBe(cells)
    expect(cells.userData.el.node.instanceHitAt(25).id).toBe('cell-26')
    cells.getColorAt(25, color)
    expect(color.getHex()).toBe(0xff591f)
    cells.getMatrixAt(25, after)
    expect(after.equals(before)).toBe(false)
    const frames = vi.spyOn(stage, 'onEachFrame')
    await navigate('flow')
    expect(batches()[0].count).toBe(72)
    const current = stage.scene.getObjectByProperty('isPoints', true) as Points
    expect(current.geometry.getAttribute('position').count).toBe(2400)
    const tick = frames.mock.calls.at(-1)![0]
    const point = () => current.geometry.getAttribute('position').getX(0)
    tick(0, 1)
    const start = point()
    tick(500, 2)
    const moved = point()
    expect(moved).not.toBe(start)
    await wrapper.get('input').setValue('0')
    tick(1000, 3)
    expect(point()).toBe(moved)
    await navigate('inspection')
    expect(wrapper.get('.reading').text()).toContain('400 boxes')
    await wrapper.findAll('.options button')[3].trigger('click')
    expect(wrapper.get('.reading').text()).toContain('8,000 boxes')
    expect(batches()[0].count).toBe(8000)
    await navigate('ribbon')
    expect(mounts.mock.calls).toHaveLength(1)
  } finally {
    wrapper.unmount()
  }
})
