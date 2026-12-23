import { describe, expect, it } from 'vitest'
import { compose } from '@vuetrex/vuetrex'
import { serviceRecipe, type Snapshot } from '../../docs/examples/src/serviceRecipe.js'

describe('composition recipe example', () => {
  it('drops both directions of a stopped service and repositions the survivors', () => {
    const snapshot: Snapshot = {
      services: [
        { id: 'cache', status: 'running', pods: [40, 26] },
        { id: 'catalog', status: 'running', pods: [13, 18] },
        { id: 'gateway', status: 'running', pods: [52, 46] },
      ],
      links: [
        { id: 'in', from: 'gateway', to: 'cache' },
        { id: 'out', from: 'cache', to: 'catalog' },
        { id: 'keep', from: 'gateway', to: 'catalog' },
      ],
    }
    const initial = compose(serviceRecipe, snapshot).fragment
    expect(initial.nodes.map(node => node.data.rate)).toEqual([66, 31, 98])
    expect(initial.connections).toHaveLength(3)

    snapshot.services[0].status = 'stopped'
    const stopped = compose(serviceRecipe, snapshot).fragment
    expect(stopped.connections.map(link => link.id)).toEqual(['keep'])
    expect(stopped.labels.map(label => label.target)).toEqual(['catalog', 'gateway'])
    expect(stopped.nodes.map(node => node.data)).toEqual(initial.nodes.slice(1).map(node => node.data))
    expect(stopped.nodes[0].placement.position).toEqual(initial.nodes[0].placement.position)

    snapshot.services[0].status = 'running'
    expect(compose(serviceRecipe, snapshot).fragment).toEqual(initial)
  })
})
