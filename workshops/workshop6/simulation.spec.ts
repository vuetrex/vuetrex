import { describe, expect, it } from 'vitest'
import { CHEMISTRIES, Morphogenesis } from './simulation.js'
import { ObservatoryBackend, type ObservatoryControl } from './observatory.js'

describe('Lacuna chemistry', () => {
  it('reproduces a seeded experiment exactly', () => {
    const a = new Morphogenesis(32, 20, 42), b = new Morphogenesis(32, 20, 42)
    a.step(80); b.step(80)
    expect(a.a).toEqual(b.a)
    expect(a.b).toEqual(b.b)
    expect(a.steps).toBe(80)
  })

  it('diffuses across both periodic seams', () => {
    const s = new Morphogenesis(20, 20)
    s.a.fill(1); s.b.fill(0)
    s.seed(0, 0, 0)
    s.step()
    expect(s.b[19]).toBeGreaterThan(0)
    expect(s.b[19 * 20]).toBeGreaterThan(0)
    expect(s.b[10 * 20 + 10]).toBe(0)
  })

  it.each(Object.entries(CHEMISTRIES))('keeps %s bounded and active after sustained integration', (_, chemistry) => {
    const s = new Morphogenesis(48, 28)
    Object.assign(s, { feed: chemistry.feed, kill: chemistry.kill })
    s.step(1200)
    for (const field of [s.a, s.b]) for (const value of field) {
      expect(Number.isFinite(value) && value >= 0 && value <= 1).toBe(true)
    }
    expect(s.coverage).toBeGreaterThan(0.01)
    expect(s.coverage).toBeLessThan(0.95)
  })

  it('sustains the full 3,136-scale specimen', () => {
    const s = new Morphogenesis()
    s.step(3000)
    expect(s.count).toBe(3136)
    expect(s.coverage).toBeGreaterThan(0.1)
    expect(s.coverage).toBeLessThan(0.9)
    s.reset(17)
    expect(s.steps).toBe(0)
    expect(s.b).toEqual(new Morphogenesis().b)
  })

  it('new chemistry changes the future without resetting the specimen', () => {
    const a = new Morphogenesis(32, 20), b = new Morphogenesis(32, 20)
    a.step(100); b.step(100)
    b.feed = CHEMISTRIES.mitosis.feed; b.kill = CHEMISTRIES.mitosis.kill
    a.step(100); b.step(100)
    expect(a.b).not.toEqual(b.b)
    expect(a.steps).toBe(b.steps)
  })
})

describe('Lacuna tissue memory', () => {
  it('propagates beyond the touched patch and keeps beating without more clicks', () => {
    const s = new Morphogenesis()
    s.step(160)
    s.inoculate(56, 14)
    const remote = 14 * s.width + 64
    expect(s.excitation[remote]).toBe(0)
    s.step(80)
    expect(s.excitation[remote]).toBeGreaterThan(0.5)
    s.step(320)
    expect(s.excitation[remote]).toBeLessThan(0.05)
    s.step(320)
    expect(s.excitation[remote]).toBeGreaterThan(0.5)
    expect(s.sourceCount).toBe(1)
  })

  it('retains deposits, changes chemical evolution, and clears memory on regrow', () => {
    const a = new Morphogenesis(), b = new Morphogenesis()
    a.step(160); b.step(160)
    a.inoculate(56, 14)
    b.seed(56, 14, 4)
    const initialMemory = a.memory.slice()
    a.step(1800); b.step(1800)
    for (let i = 0; i < a.count; i++) expect(a.memory[i]).toBeGreaterThanOrEqual(initialMemory[i]!)
    expect(a.rememberedFraction).toBeGreaterThan(0.1)
    expect(a.b).not.toEqual(b.b)
    a.reset()
    expect(a.sourceCount).toBe(0)
    expect(a.memory.every(value => value === 0)).toBe(true)
    expect(a.excitation.every(value => value === 0)).toBe(true)
  })

  it('reuses a retouched pacemaker and remains bounded with interacting fronts', () => {
    const s = new Morphogenesis(48, 28)
    for (let i = 0; i < 12; i++) s.inoculate(i * 4, i * 2)
    s.inoculate(0, 0)
    expect(s.sourceCount).toBe(12)
    s.step(2600)
    for (const field of [s.a, s.b, s.memory, s.excitation]) {
      expect(field.every(value => Number.isFinite(value) && value >= 0 && value <= 1)).toBe(true)
    }
  })
})

describe('Lacuna backend ownership', () => {
  it('retains simulation while held, resumes, and disposes each owned resource once', () => {
    const control: ObservatoryControl = { simulation: new Morphogenesis(32, 20), paused: true, speed: 1, relief: 1, rotation: true }
    const backend = new ObservatoryBackend(control)
    const initial = control.simulation.steps
    backend.update(1, 0.04)
    expect(control.simulation.steps).toBe(initial)
    control.paused = false
    backend.update(2, 0.04)
    expect(control.simulation.steps).toBeGreaterThan(initial)
    const resources = new Set<any>()
    backend.object.traverse((object: any) => {
      if (object.geometry) resources.add(object.geometry)
      if (object.material) resources.add(object.material)
    })
    const counts = new Map<any, number>()
    for (const resource of resources) resource.addEventListener('dispose', () => counts.set(resource, (counts.get(resource) ?? 0) + 1))
    backend.dispose(); backend.dispose()
    for (const resource of resources) expect(counts.get(resource)).toBe(1)
    expect(backend.object.children).toHaveLength(0)
  })
})
