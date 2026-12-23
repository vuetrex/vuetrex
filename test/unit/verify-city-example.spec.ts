import { afterEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { nextTick } from 'vue'
import { PerspectiveCamera, Vector3 } from 'three'
import type { VxCameraOrbit } from '@/lib-components/index.js'
import { evaluateGeometry } from '@/lib-components/geometry/compiler/evaluator.js'
import { geometrySetBounds } from '@/lib-components/geometry/compiler/bounds.js'
import { GeometryPrototypeRegistry } from '@/lib-components/geometry/compiler/prototypes.js'
import { geo } from '@/lib-components/geometry/index.js'
import { carPose, createCityBlock, createTraffic, lots, street, roadLength, trafficParameters } from '../../docs/examples/src/cityBlock.js'
import CityBlockScene from '../../docs/examples/src/CityBlockScene.vue'

// Test the example against current source; the documentation build tests the package artifact.
vi.mock('@vuetrex/vuetrex', async () => ({
  ...await import('@/lib-components/geometry/index.js'),
  ...await import('@/lib-components/scene/studioLook.js'),
  Vuetrex: { template: '<div><slot /></div>' },
}))

afterEach(() => vi.unstubAllGlobals())

describe('city notebook example', () => {
  it('wraps travel distance and turns the car to face each street', () => {
    expect(carPose(0)).toEqual(carPose(roadLength))
    expect(carPose(-1)).toEqual(carPose(roadLength - 1))
    expect(carPose(1).position).toEqual([-2.35, 0.16, -2.75])
    expect(carPose(7).rotation[1]).toBe(-Math.PI / 2)
    expect(carPose(13).rotation[1]).toBe(-Math.PI)
    expect(carPose(20).rotation[1]).toBeCloseTo(Math.PI / 2)
    expect(trafficParameters(0, 3)).toEqual({})
    expect(Object.keys(trafficParameters(12, 3))).toHaveLength(24)
  })

  it('centers windows between posts and slabs on both axes', () => {
    const prototypes = new GeometryPrototypeRegistry()
    try {
      prototypes.beginCompilation()
      const { records } = evaluateGeometry(createCityBlock(true), prototypes, { skyline: [1, 1, 1] })
      prototypes.endCompilation()
      const windows = records.filter(record => record.materialKey === 'window')
      expect(windows).toHaveLength(2 * lots.reduce((sum, lot) => sum + lot.floors, 0))
      for (const record of windows) {
        const { x, y, z } = new Vector3().setFromMatrixPosition(record.matrix)
        const index = lots.findIndex(lot => lot === record.context.item)
        const lot = lots[index]
        const floor = Math.floor((y - 0.24) / 0.37)
        const offset = ((floor + index) % 3 - 1) * (index % 2 ? 0.3 : 0.265)
        expect((x - lot.x) / lot.width - (z - lot.z) / lot.depth).toBeCloseTo(offset, 5)
        expect(y - 0.24 - floor * 0.37).toBeCloseTo(floor === 0 ? 0.13875 : 0.14, 5)
      }
    } finally {
      prototypes.dispose()
    }
  })

  it('keeps ground bounds, keys, and prototypes stable across animation and skyline updates', () => {
    const prototypes = new GeometryPrototypeRegistry()
    try {
      const graph = geo.join([street, createCityBlock(true), createTraffic(12)])
      prototypes.beginCompilation()
      const before = evaluateGeometry(graph, prototypes, { skyline: [1, 1, 1], ...trafficParameters(12, 0) })
      prototypes.endCompilation()
      prototypes.beginCompilation()
      const after = evaluateGeometry(graph, prototypes, { skyline: [1, 1.5, 1], ...trafficParameters(12, 3) })
      prototypes.endCompilation()
      expect(after.records.map(record => record.key)).toEqual(before.records.map(record => record.key))
      // Boxes and tree crowns use one shared prototype each.
      expect(new Set(before.records.map(record => record.prototype)).size).toBe(2)
      expect(after.records.every((record, i) => record.prototype === before.records[i].prototype)).toBe(true)
      const pavement = before.records.findIndex(record => record.materialKey === 'pavement')
      expect(after.records[pavement].matrix.equals(before.records[pavement].matrix)).toBe(true)
      expect(after.records[0].prototype).toBe(before.records[0].prototype)
      expect(geometrySetBounds(before).min.y).toBeCloseTo(0)
      expect(geometrySetBounds(after).min.y).toBeCloseTo(0)
      expect(geometrySetBounds(after).max.y).toBeGreaterThan(geometrySetBounds(before).max.y)
      const carsBefore = before.records.filter(record => record.materialKey === 'car')
      const carsAfter = after.records.filter(record => record.materialKey === 'car')
      expect(carsBefore).toHaveLength(24) // 12 bodies and 12 roofs
      expect(carsBefore[0].matrix.equals(carsAfter[0].matrix)).toBe(false)
      const buildings = after.records.filter(record => record.materialKey === 'facade'
        && lots.some(lot => lot === record.context.item))
      expect(buildings).toHaveLength(lots.length)
      for (const record of buildings) {
        expect(geometrySetBounds({ records: [record] }).min.y).toBeCloseTo(0.24)
      }
      expect(geometrySetBounds(after).getSize(new Vector3()).x).toBeCloseTo(8.4)
    } finally {
      prototypes.dispose()
    }
  })

  it('supports empty traffic and reproducible window and occupancy changes at six fixed addresses', () => {
    const prototypes = new GeometryPrototypeRegistry()
    try {
      const cars = evaluateGeometry(createTraffic(24), prototypes)
      expect(evaluateGeometry(createTraffic(0), prototypes).records).toHaveLength(0)
      expect(cars.records.filter(record => record.materialKey === 'car')).toHaveLength(48)
      const a = evaluateGeometry(createCityBlock(true), prototypes)
      const b = evaluateGeometry(createCityBlock(true), prototypes)
      const c = evaluateGeometry(createCityBlock(false), prototypes)
      const facades = (set: typeof a) => set.records.filter(record => record.materialKey === 'facade')
        .map(record => ({ lot: record.context.item, matrix: record.matrix.toArray() }))
      expect(facades(a).map(record => record.lot)).toEqual(lots)
      expect(lots).toHaveLength(6)
      expect(facades(a)).toEqual(facades(b))
      expect(facades(a)).toEqual(facades(c))
      expect(a.records.some(record => record.materialKey === 'window')).toBe(true)
      expect(c.records.some(record => record.materialKey === 'window')).toBe(false)
      expect(new Set(c.records.map(record => record.key)).size).toBe(c.records.length)
    } finally {
      prototypes.dispose()
    }
  })

  it('keeps the road and full-height buildings in frame on desktop and narrow viewports', async () => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} })
    let resize: (width: number, height: number) => void = () => {}
    vi.stubGlobal('ResizeObserver', class {
      constructor(callback: (entries: { contentRect: { width: number, height: number } }[]) => void) {
        resize = (width, height) => callback([{ contentRect: { width, height } }])
      }
      observe() {}
      disconnect() {}
    })
    const wrapper = mount(CityBlockScene)
    const prototypes = new GeometryPrototypeRegistry()
    try {
      const state = wrapper.vm as unknown as { orbit: VxCameraOrbit }
      const graph = geo.join([street, createCityBlock(true)])
      const { records } = evaluateGeometry(graph, prototypes, { skyline: [1, 1.6, 1] })
      for (const [width, height] of [[960, 468], [356, 304], [320, 340]]) {
        resize(width, height)
        for (const lot of [undefined, ...lots]) {
          await wrapper.get('select').setValue(lot?.id ?? 'scene')
          const { target, azimuth, radius, height: y } = state.orbit
          const a = azimuth * Math.PI / 180
          const camera = new PerspectiveCamera(40, width / height, 0.1, 64)
          camera.position.set(target[0] + radius * Math.sin(a), y, target[2] + radius * Math.cos(a))
          camera.lookAt(...target)
          camera.updateMatrixWorld()
          let extent = 0
          for (const record of records) {
            if (lot && record.context.item !== lot) continue
            const bounds = geometrySetBounds({ records: [record] })
            // The layer adds 0.23 above the root's -0.10 offset.
            for (const x of [bounds.min.x, bounds.max.x]) {
              for (const y of [bounds.min.y, bounds.max.y]) {
                for (const z of [bounds.min.z, bounds.max.z]) {
                  const p = new Vector3(x, y + 0.13, z).project(camera)
                  extent = Math.max(extent, Math.abs(p.x), Math.abs(p.y))
                }
              }
            }
          }
          expect(extent).toBeGreaterThan(0)
          expect(extent, `${width} × ${height} · ${lot?.id ?? 'overview'}`).toBeLessThan(0.98)
        }
      }
    } finally {
      wrapper.unmount()
      prototypes.dispose()
    }
  })

  it('honors reduced motion, reacts to controls, pauses, and releases animation resources', async () => {
    let callback: FrameRequestCallback = () => {}
    const cancel = vi.fn(() => { callback = () => {} })
    const disconnect = vi.fn()
    const resized = vi.fn()
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect = resized })
    vi.stubGlobal('requestAnimationFrame', vi.fn((fn: FrameRequestCallback) => { callback = fn; return 42 }))
    vi.stubGlobal('cancelAnimationFrame', cancel)
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect = disconnect })
    const wrapper = mount(CityBlockScene)
    try {
      await nextTick()
      const state = wrapper.vm as unknown as { distance: number; city: object; traffic: object; orbit: object }
      const initialGraph = state.city
      const initialTraffic = state.traffic
      const initialCamera = state.orbit
      const initialDistance = state.distance
      const pause = wrapper.findAll('button').find(button => button.text().includes('traffic'))!
      expect(wrapper.text()).toContain('Resume traffic')
      expect(requestAnimationFrame).not.toHaveBeenCalled()
      const now = performance.now()
      callback(now + 100)
      expect(state.distance).toBe(initialDistance)
      await pause.trigger('click')
      callback(now + 200)
      await nextTick()
      expect(state.distance).toBeGreaterThan(initialDistance)
      expect(state.city).toBe(initialGraph)
      await wrapper.get('input[aria-label="Skyline height"]').setValue('1.5')
      expect(wrapper.text()).toContain('1.5×')
      expect(state.orbit).toBe(initialCamera)
      expect(state.city).toBe(initialGraph)
      expect(state.traffic).toBe(initialTraffic)
      const moving = state.distance
      callback(now + 250)
      expect(state.distance).toBeGreaterThan(moving)
      await pause.trigger('click')
      const pausedDistance = state.distance
      callback(now + 300)
      expect(state.distance).toBe(pausedDistance)
      await wrapper.get('input[aria-label="Number of cars"]').setValue('0')
      expect(wrapper.text()).toContain('0 cars')
      expect(state.traffic).not.toBe(initialTraffic)
      expect(state.city).toBe(initialGraph)
      await wrapper.get('select').setValue('cedar')
      expect(state.orbit).not.toEqual(initialCamera)
      await wrapper.get('select').setValue('scene')
      expect(state.orbit).toEqual(initialCamera)
      await pause.trigger('click')
      expect(wrapper.text()).toContain('Pause traffic')
      callback(now + 400)
      expect(state.distance).toBe(pausedDistance)
      await wrapper.get('input[aria-label="Number of cars"]').setValue('8')
      callback(now + 500)
      expect(state.distance).toBeGreaterThan(pausedDistance)
      expect(cancel).toHaveBeenCalledOnce()
    } finally {
      wrapper.unmount()
    }
    expect(cancel).toHaveBeenCalledTimes(2)
    expect(cancel).toHaveBeenCalledWith(42)
    expect(disconnect).toHaveBeenCalledOnce()
    expect(resized).toHaveBeenCalledOnce()
  })
})
