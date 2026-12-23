import { describe, expect, it } from 'vitest'
import { nextGeneration, side, index } from '../../docs/examples/src/colony.js'

describe('interactive automaton', () => {
  it('uses the same generation for all cells, including neighbours across seams', () => {
    const field = Array<number>(side * side).fill(0)
    field[index(-1, 0)] = 1
    field[index(0, 0)] = 1
    const result = nextGeneration(field)
    expect(result[index(0, -1)]).toBe(1)
    expect(result[index(-1, 1)]).toBe(1)
    expect(result.filter(x => x === 1)).toHaveLength(4)
    expect(result.filter(x => x === 2)).toHaveLength(2)
    expect(field[index(-1, 0)]).toBe(1)
    expect(nextGeneration(result)[index(-1, 0)]).toBe(0)
  })

  it('leaves an empty plate still and requires exactly two firing neighbours', () => {
    const field = Array<number>(side * side).fill(0)
    expect(nextGeneration(field)).toEqual(field)
    for (let x = 3; x < 6; x++) field[index(x, 1)] = 1
    const result = nextGeneration(field)
    expect(result[index(4, 2)]).toBe(0)
    expect(result[index(5, 2)]).toBe(1)
    expect(result[index(6, 2)]).toBe(0)
  })
})
