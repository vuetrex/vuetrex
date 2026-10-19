import { expect, it } from 'vitest'
import { SearchQueue } from '@/lib-components/connectors/strategies/queue.js'

it('keeps the best candidate first as a search frontier grows, shrinks, and receives improvements', () => {
    const compare = (a: { cost: number; key: number }, b: { cost: number; key: number }) => a.cost - b.cost || a.key - b.key
    const queue = new SearchQueue(compare)
    const reference: Array<{ cost: number; key: number }> = []
    expect(queue.pop()).toBeUndefined()
    for (let i = 0; i < 1000; i++) {
        const candidate = { cost: (i * 7919) % 137, key: i }
        queue.push(candidate)
        reference.push(candidate)
        if (i % 3 === 0) {
            reference.sort(compare)
            expect(queue.pop()).toBe(reference.shift())
        }
        expect(queue.length).toBe(reference.length)
    }
    reference.sort(compare)
    for (const candidate of reference) expect(queue.pop()).toBe(candidate)
    expect(queue.length).toBe(0)
    expect(queue.pop()).toBeUndefined()
})
