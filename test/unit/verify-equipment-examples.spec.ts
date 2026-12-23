import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import Equipment from '../../docs/examples/src/Equipment.vue'
import Visuals from '../../docs/examples/src/Visuals.vue'
import ReactiveLayoutScene from '../../docs/examples/src/ReactiveLayoutScene.vue'

// Exercise the Vue controls, keyed components and actual layout operators.
// The documentation browser tests cover the Three.js realization.
vi.mock('@vuetrex/vuetrex', async () => ({
  ...await import('@/lib-components/nodes/layouts.js'),
  ...await import('@/lib-components/styling/finishes.js'),
  ...await import('@/lib-components/scene/studioLook.js'),
  Vuetrex: { template: '<div><slot /></div>' },
}))

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('equipment examples', () => {
  it('keeps demand constant through a failure, restores the exact snapshot and clears the timer', async () => {
    vi.useFakeTimers()
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const pending = vi.getTimerCount()
    const wrapper = mount(Visuals)
    const units = () => wrapper.findAllComponents(Equipment)
    const rates = () => units().map(unit => Math.round(unit.props('load') * 100))
    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0)
    try {
      const original = rates()
      expect(original).toHaveLength(6)
      const [failure, run] = wrapper.findAll('button')
      expect(run.text()).toBe('Resume')
      await vi.advanceTimersByTimeAsync(2200)
      expect(rates()).toEqual(original)

      for (const [i, unit] of units().entries()) {
        await wrapper.get('select').setValue(unit.props('id'))
        await failure.trigger('click')
        expect(unit.props('selected')).toBe(true)
        expect(unit.props('offline')).toBe(true)
        const redistributed = rates()
        expect(redistributed[i]).toBe(0)
        expect(sum(redistributed)).toBe(sum(original))
        expect(redistributed.every((value, j) => i === j || value > original[j])).toBe(true)
        await failure.trigger('click')
        expect(rates()).toEqual(original)
      }
      await run.trigger('click')
      await vi.advanceTimersByTimeAsync(1100)
      expect(rates()).not.toEqual(original)
    } finally {
      wrapper.unmount()
    }
    expect(vi.getTimerCount()).toBe(pending)
  })

  it('moves the same keyed unit, skips reduced motion and cancels interrupted transitions', async () => {
    let reduced = true
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
    const frames: FrameRequestCallback[] = []
    const cancel = vi.fn()
    vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => frames.push(fn))
    vi.stubGlobal('cancelAnimationFrame', cancel)
    const wrapper = mount(ReactiveLayoutScene)
    const unit = () => wrapper.findAllComponents(Equipment)[3]
    const position = () => unit().props('placement')!.position
    const move = (name: string) => wrapper.findAll('button').find(b => b.text() === name)!.trigger('click')
    try {
      const original = unit().vm.$.uid
      await wrapper.get('select').setValue('edge-4')
      for (const layout of ['Row', 'Layer', 'Grid', 'Stack']) {
        const before = position()
        await move(layout)
        expect(position().equals(before)).toBe(false)
        expect(unit().vm.$.uid).toBe(original)
        expect(unit().props('selected')).toBe(true)
      }
      expect(frames).toHaveLength(0)
      reduced = false
      await move('Ring')
      const before = position()
      frames[0](performance.now() + 300)
      await nextTick()
      expect(position().y).toBeGreaterThan(0)
      expect(position().y).toBeLessThan(before.y)
      await move('Grid')
      expect(cancel).toHaveBeenCalledWith(2)
    } finally {
      wrapper.unmount()
    }
    expect(cancel).toHaveBeenLastCalledWith(3)
  })
})
