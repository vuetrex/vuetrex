import { mount } from '@vue/test-utils'
import gsap from 'gsap'
import { h } from 'vue'
import { afterEach, describe, expect, it, vi } from 'vitest'
import LifeCycle from '@/lib-components/three/lifecycle.js'
import Scene from '@/lib-components/three/scene.js'
import Vuetrex from '@/lib-components/vuetrex.js'

function mockTicker() {
    const listeners = new Set<gsap.TickerCallback>()
    const fps = vi.spyOn(gsap.ticker, 'fps').mockImplementation(() => {})
    const add = vi.spyOn(gsap.ticker, 'add').mockImplementation(fn => {
        listeners.add(fn)
        return fn
    })
    const remove = vi.spyOn(gsap.ticker, 'remove').mockImplementation(fn => {
        listeners.delete(fn)
    })
    let time = 0
    let frame = 0
    function tick(ms: number) {
        time += ms
        frame++
        for (const fn of listeners) fn(time / 1000, ms, frame, ms)
    }
    return { fps, add, remove, tick, listeners }
}

describe('scene render loop', () => {
    afterEach(() => vi.restoreAllMocks())

    it('paces only the scene at 25 fps and preserves elapsed time across uneven ticks', () => {
        const ticker = mockTicker()
        const host = vi.fn()
        gsap.ticker.add(host)
        const loop = new LifeCycle()
        const render = vi.spyOn(loop, 'render')
        const animate = vi.fn()
        loop.registerAnimation(animate)
        loop.start()
        for (let i = 0; i < 20; i++) {
            ticker.tick(17)
            ticker.tick(16)
            ticker.tick(17)
        }
        expect(ticker.fps).not.toHaveBeenCalled()
        expect(host).toHaveBeenCalledTimes(60)
        expect(render).toHaveBeenCalledTimes(25)
        expect(animate).toHaveBeenLastCalledWith(1000, 25)
        ticker.tick(150)
        expect(animate).toHaveBeenLastCalledWith(1150, 26)
        loop.stopRenderLoop()
        expect([...ticker.listeners]).toEqual([host])
    })

    it('can start stopped, resume without counting paused time and detach exactly once', () => {
        const ticker = mockTicker()
        const loop = new LifeCycle()
        const animate = vi.fn()
        loop.registerAnimation(animate)
        expect(ticker.add).not.toHaveBeenCalled()
        loop.unpause()
        loop.start()
        ticker.tick(20)
        loop.pause()
        loop.pause()
        ticker.tick(500)
        expect(animate).not.toHaveBeenCalled()
        loop.unpause()
        loop.unpause()
        ticker.tick(20)
        expect(animate).toHaveBeenCalledExactlyOnceWith(40, 1)
        loop.stopRenderLoop()
        loop.stopRenderLoop()
        expect(ticker.add).toHaveBeenCalledTimes(2)
        expect(ticker.remove).toHaveBeenCalledTimes(2)
        expect(ticker.listeners.size).toBe(0)
    })

    it('detaches a destroyed scene permanently without stopping another scene', () => {
        const ticker = mockTicker()
        vi.spyOn(Scene.prototype, 'createRenderer').mockImplementation(() => ({
            domElement: document.createElement('canvas'),
            dispose: vi.fn(),
            forceContextLoss: vi.fn(),
        } as unknown as ReturnType<Scene['createRenderer']>))
        const first = new Scene(document.createElement('div'))
        const second = new Scene(document.createElement('div'))
        first.start()
        second.start()
        expect(ticker.listeners.size).toBe(2)
        first.destroy()
        first.unpause()
        expect([...ticker.listeners]).toEqual([ticker.add.mock.calls[1][0]])
        second.destroy()
        expect(ticker.listeners.size).toBe(0)
    })

    it('never subscribes when WebGL initialization fails, even on repeated mounts', () => {
        const ticker = mockTicker()
        vi.spyOn(console, 'error').mockImplementation(() => {})
        vi.spyOn(Scene.prototype, 'createRenderer').mockImplementation(() => {
            throw new Error('WebGL unavailable')
        })
        for (let i = 0; i < 3; i++) {
            const wrapper = mount(Vuetrex, { slots: { default: () => h('vx-box') } })
            expect(wrapper.emitted('scene-error')?.[0]?.[0]).toMatchObject({ phase: 'mount', message: 'WebGL unavailable' })
            wrapper.unmount()
        }
        expect(ticker.add).not.toHaveBeenCalled()
        expect(ticker.fps).not.toHaveBeenCalled()
    })
})
