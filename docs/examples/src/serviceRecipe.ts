import {
  aggregate, connect, encode, filter, label, ring, type RepresentationRecipe,
} from '@vuetrex/vuetrex'

// #region snapshot
interface Service {
  id: string
  status: 'running' | 'stopped'
  pods: number[] // Requests per second, one reading per pod
}

export interface Snapshot {
  services: Service[]
  links: Array<{ id: string; from: string; to: string }>
}

type Summary = { id: string; rate: number }
type Prepared = { services: Summary[]; links: Snapshot['links'] }
// #endregion snapshot

// #region recipe
export const serviceRecipe = {
  select(snapshot) {
    const services = filter(snapshot.services, service => service.status === 'running')
    const visible = new Set(services.map(service => service.id))
    const links = snapshot.links.filter(link => visible.has(link.from) && visible.has(link.to))
    return { services, links }
  },

  aggregate(snapshot) {
    const services = snapshot.services.map(service => ({
      id: service.id,
      rate: aggregate(service.pods, (sum, requests) => sum + requests, 0),
    }))
    return { services, links: snapshot.links }
  },

  arrange(snapshot, context) {
    return ring(snapshot.services, context, { radius: 2.65 })
  },

  emit(snapshot, placements) {
    const nodes = encode(snapshot.services, placements, { id: service => service.id })
    return label(connect(nodes, snapshot.links), node => node.data.id)
  },

  capabilities: [],
} satisfies RepresentationRecipe<Snapshot, Snapshot, Prepared, Summary>
// #endregion recipe
