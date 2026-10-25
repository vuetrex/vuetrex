import { describe, expect, it } from 'vitest'
import { geometryGraphSignature, inspectGeometry } from '@/lib-components/index.js'
import { boardTraces, cableEntranceParameters, cableField, dial } from './geometry.js'

describe('Workshop 5 authored geometry', () => {
  it('animates instance transforms without changing topology and restores the authored shape', () => {
    const graph = cableField()
    const signature = geometryGraphSignature(graph)
    const baseline = inspectGeometry(graph)
    for (const progress of [0, 0.3, 0.6, 1]) {
      const state = inspectGeometry(graph, cableEntranceParameters(progress))
      expect(state.recordCount).toBe(baseline.recordCount)
      expect(state.prototypeCount).toBe(baseline.prototypeCount)
      expect(state.bounds!.size.every(Number.isFinite)).toBe(true)
      if (progress === 1) expect(state.bounds).toEqual(baseline.bounds)
    }
    expect(geometryGraphSignature(graph)).toBe(signature)
  })

  it('keeps cable and trace bounds inside the chassis and above its surface', () => {
    for (const graph of [cableField(), boardTraces()]) {
      const inspection = inspectGeometry(graph)
      expect(inspection.warnings).toEqual([])
      expect(inspection.bounds).not.toBeNull()
      const { min, max } = inspection.bounds!
      expect([...min, ...max].every(Number.isFinite)).toBe(true)
      expect(min[0]).toBeGreaterThan(-9.3)
      expect(max[0]).toBeLessThan(9.3)
      expect(min[2]).toBeGreaterThan(-5.8)
      expect(max[2]).toBeLessThan(5.8)
      expect(min[1]).toBeGreaterThan(0.455)
    }
  })

  it('authors deterministic graphs with shared dial tick topology', () => {
    expect(geometryGraphSignature(cableField())).toBe(geometryGraphSignature(cableField()))
    const inspection = inspectGeometry(dial(0.57, 0.68))
    expect(inspection.recordCount).toBe(65)
    expect(inspection.prototypeCount).toBeLessThan(inspection.recordCount / 4)
    expect(inspection.warnings).toEqual([])
  })
})
