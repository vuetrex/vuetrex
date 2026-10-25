import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { geometryGraphSignature, inspectGeometry } from '@/lib-components/index.js'
import { evaluateGeometry } from '@/lib-components/geometry/compiler/evaluator.js'
import { GeometryPrototypeRegistry } from '@/lib-components/geometry/compiler/prototypes.js'
import { tree2, type TreeParameters } from './tree.js'

const parameters: TreeParameters = {
  height: 1.45, trunkRadius: 0.035, branchCount: 11, branchLength: 0.8,
  forkCount: 2, leafCount: 7, leafSize: 0.1, spread: 1.05, seed: 31,
}

describe('Workshop 5 tree', () => {
  it('is repeatable, shares prototypes, and fits the miniature display', () => {
    const graph = tree2(parameters)
    expect(geometryGraphSignature(graph) === geometryGraphSignature(tree2(parameters))).toBe(true)
    expect(geometryGraphSignature(graph) === geometryGraphSignature(tree2({ ...parameters, seed: 32 }))).toBe(false)
    const result = inspectGeometry(graph)
    expect(result.warnings).toEqual([])
    expect(result.prototypeCount).toBe(2)
    expect(result.bounds!.size.every(Number.isFinite)).toBe(true)
    expect(result.bounds!.size[0]).toBeLessThan(2.7)
    expect(result.bounds!.size[2]).toBeLessThan(2.7)
  })

  it('makes the distal leaves smaller and keeps record keys unique', () => {
    const prototypes = new GeometryPrototypeRegistry()
    try {
      const records = evaluateGeometry(tree2(parameters), prototypes).records
      const lengthOf = (group: string) => {
        const leaf = records.find(r => r.groups.includes(group))!
        expect(leaf).toBeDefined()
        return new Vector3().setFromMatrixColumn(leaf.matrix, 1).length()
      }
      expect(lengthOf('branch-0-0-0-0-leaf-6')).toBeLessThan(lengthOf('branch-0-0-0-0-leaf-0') * 0.7)
      expect(new Set(records.map(r => r.key)).size).toBe(records.length)
    } finally {
      prototypes.dispose()
    }
  })
})
