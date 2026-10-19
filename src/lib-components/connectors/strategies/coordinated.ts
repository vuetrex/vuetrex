import * as THREE from 'three'
import type { AuthoredConnectorRecord, ConnectorRuntimeStrategyContext, ResolvedConnectorEndpoint } from '../compiler/types.js'
import { stableValue } from '../compiler/evaluator.js'
import { SearchQueue } from './queue.js'

interface Route {
    key: string
    record: AuthoredConnectorRecord
    context: ConnectorRuntimeStrategyContext
}
interface PlannedRoute { context: ConnectorRuntimeStrategyContext; points: readonly THREE.Vector3[] }
interface CoordinatedPlan { signature: string; paths: Map<string, PlannedRoute> }
interface Segment { a: THREE.Vector3; b: THREE.Vector3; route: Route }
const EPS = 1e-7

/** Collection-wide planning; authored ports, lanes and non-orthogonal strategies stay independent. */
export function coordinateRoutes(input: readonly Route[], previous?: CoordinatedPlan): CoordinatedPlan {
    const signature = stableValue([...input].sort((a, b) => a.key.localeCompare(b.key)).map(route => ({
        key: route.key, routing: route.record.routeSignature, bundle: route.record.bundleKey, context: route.context,
    })))
    // Compare raw spatial inputs before ports are redistributed or any searches run.
    if (previous?.signature === signature) return previous
    const routes = input.map(route => ({ ...route, context: { ...route.context } })).sort((a, b) => a.key.localeCompare(b.key))
    type Port = { route: Route; role: 'from' | 'to' }
    const nodes = new Map<string, Port[]>()
    for (const route of routes) for (const role of ['from', 'to'] as const) {
        const endpoint = route.context[role]
        const reference = endpoint.reference
        const port = typeof reference === 'object' && 'node' in reference && reference.port !== undefined
            ? reference.port : role === 'from' ? route.record.routing.fromPort : route.record.routing.toPort
        if (port !== 'auto' || !endpoint.nodeId || !endpoint.bounds || Math.abs(endpoint.normal.y) > EPS) continue
        const group = nodes.get(endpoint.nodeId) ?? []
        group.push({ route, role })
        nodes.set(endpoint.nodeId, group)
    }
    const ports = new Map<string, Port[]>()
    for (const group of [...nodes.values()].sort((a, b) => b.length - a.length)) {
        const center = group[0].route.context[group[0].role].bounds!.getCenter(new THREE.Vector3())
        const toward = group.reduce((sum, { route, role }) => sum.add(route.context[role === 'from' ? 'to' : 'from'].point), new THREE.Vector3())
            .multiplyScalar(1 / group.length).sub(center)
        // Let a hub establish the approach direction for its less-connected neighbors.
        const hub = group.map(({ route, role }) => route.context[role === 'from' ? 'to' : 'from'])
            .find(endpoint => endpoint.nodeId && (nodes.get(endpoint.nodeId)?.length ?? 0) > group.length)
        const axis = hub ? Math.abs(hub.normal.x) > 0.5 ? 'x' : 'z'
            : Math.abs(toward.x) >= Math.abs(toward.z) ? 'x' : 'z'
        const sign = toward[axis] >= 0 ? 1 : -1
        for (const entry of group) {
            const { route, role } = entry
            let endpoint = route.context[role]
            const neighbor = route.context[role === 'from' ? 'to' : 'from']
            if ((neighbor.point[axis] - center[axis]) * sign > EPS && (group.length > 1 || hub)) {
                const point = endpoint.bounds!.getCenter(new THREE.Vector3()), normal = new THREE.Vector3()
                point.y = endpoint.point.y
                point[axis] = sign > 0 ? endpoint.bounds!.max[axis] : endpoint.bounds!.min[axis]
                normal[axis] = sign
                endpoint = placePort(endpoint, point, normal)
                route.context = { ...route.context, [role]: endpoint }
            }
            const key = `${endpoint.nodeId}:${endpoint.normal.toArray()}`
            const face = ports.get(key) ?? []
            face.push(entry)
            ports.set(key, face)
        }
    }
    for (const group of ports.values()) {
        if (group.length < 2) continue
        const axis = Math.abs(group[0].route.context[group[0].role].normal.x) > 0.5 ? 'z' : 'x'
        group.sort((a, b) => a.route.context[a.role === 'from' ? 'to' : 'from'].point[axis]
            - b.route.context[b.role === 'from' ? 'to' : 'from'].point[axis] || a.route.key.localeCompare(b.route.key))
        group.forEach(({ route, role }, index) => {
            const endpoint = route.context[role]
            const bounds = endpoint.bounds!
            const span = Math.min((bounds.max[axis] - bounds.min[axis]) * 0.65, (route.context.laneSpacing ?? route.context.clearance * 0.4) * (group.length - 1))
            const center = (bounds.min[axis] + bounds.max[axis]) / 2
            const aligned = group.findIndex(({ route, role }) => Math.abs(route.context[role === 'from' ? 'to' : 'from'].point[axis] - center) < EPS)
            const anchor = aligned < 0 ? (group.length - 1) / 2 : aligned
            const step = Math.min(span / (group.length - 1), (bounds.max[axis] - bounds.min[axis]) * 0.325 / Math.max(anchor, group.length - 1 - anchor))
            const point = endpoint.point.clone()
            point[axis] = center + (index - anchor) * step
            route.context = { ...route.context, [role]: placePort(endpoint, point) }
        })
    }

    // Exact lead/obstacle coordinates avoid the diagonal stubs introduced by raster snapping.
    const bodies = [...new Map(routes.flatMap(({ context }) => [
        ...context.obstacles.map(box => box.clone().expandByScalar(-context.clearance)),
        ...[context.from, context.to].flatMap(endpoint => endpoint.bounds ? [endpoint.bounds] : []),
    ]).map(box => [`${box.min.x}:${box.max.x}:${box.min.z}:${box.max.z}`, box])).values()]
    const xs = new Set<number>(), zs = new Set<number>()
    // Center tracks between occupied rows/columns, rather than hugging expanded bounds.
    for (const [axis, coordinates] of [['x', xs], ['z', zs]] as const) {
        const intervals = bodies.map(box => [box.min[axis], box.max[axis]]).sort((a, b) => a[0] - b[0])
        let end = intervals[0]?.[1] ?? 0
        for (const [min, max] of intervals.slice(1)) {
            if (min > end + EPS) coordinates.add((end + min) / 2)
            end = Math.max(end, max)
        }
    }
    for (const box of bodies) {
        const depth = Math.max(routes[0]?.context.clearance ?? 0, (box.max.z - box.min.z) * 0.45)
        zs.add(box.min.z - depth - EPS); zs.add(box.max.z + depth + EPS)
    }
    const add = (point: THREE.Vector3) => { xs.add(point.x); zs.add(point.z) }
    for (const route of routes) {
        const { from, to, clearance } = route.context
        const start = lead(from, route.context), end = lead(to, route.context)
        add(start); add(end)
        // A few neighboring tracks provide room for parallel lanes in the same corridor.
        const spacing = route.context.laneSpacing ?? clearance * 0.4
        for (const offset of [-1, 0, 1]) {
            xs.add((start.x + end.x) / 2 + spacing * offset)
            zs.add((start.z + end.z) / 2 + spacing * offset)
        }
        for (const box of obstacles(route.context)) {
            xs.add(box.min.x - EPS); xs.add(box.max.x + EPS)
            zs.add(box.min.z - EPS); zs.add(box.max.z + EPS)
        }
    }
    const x = [...xs].sort((a, b) => a - b), z = [...zs].sort((a, b) => a - b)
    const paths = new Map<string, PlannedRoute>()
    const segments = new Map<string, Segment[]>()
    const retained = new Set<string>()
    // Reserve still-valid paths first so new connections can route around them.
    for (const route of routes) {
        const prior = previous?.paths.get(route.key), context = route.context
        if (!prior || context.laneSpacing !== prior.context.laneSpacing
            || context.clearance !== prior.context.clearance || context.elevation !== prior.context.elevation
            || context.scale !== prior.context.scale || context.laneDistance !== prior.context.laneDistance
            || !sameEndpoint(context.from, prior.context.from) || !sameEndpoint(context.to, prior.context.to)
            || prior.points.some((b, i) => i > 0 && !clearSegment(prior.points[i - 1], b, context.obstacles))) continue
        retained.add(route.key)
        paths.set(route.key, { context, points: prior.points })
        segments.set(route.key, prior.points.slice(1).map((b, i) => ({ a: prior.points[i], b, route })))
    }
    // One initial pass and one rip-up/reroute pass limit order bias without an unbounded optimizer.
    for (const order of [routes, [...routes].reverse()]) for (const route of order) {
        const peers = [...segments].filter(([key]) => key !== route.key).flatMap(([, value]) => value)
        const context = route.context
        // Collapsed lanes between the same attachments share geometry, including reverse traffic.
        const shared = context.laneSpacing === 0 ? [...paths].find(([key, path]) => key !== route.key
            && path.context.laneSpacing === 0 && path.context.clearance === context.clearance
            && path.context.elevation === context.elevation
            && ((sameEndpoint(context.from, path.context.from) && sameEndpoint(context.to, path.context.to))
                || (sameEndpoint(context.from, path.context.to) && sameEndpoint(context.to, path.context.from)))
            && path.points.every((b, i) => i === 0 || clearSegment(path.points[i - 1], b, context.obstacles)))?.[1] : undefined
        let points = shared ? sameEndpoint(context.from, shared.context.from) ? shared.points : [...shared.points].reverse()
            : search(route, x, z, peers, bodies)
        if (!points) continue
        const prior = paths.get(route.key)
        // A cosmetic centering/reuse improvement alone must not disturb an established route.
        if (!shared && prior && retained.has(route.key) && pathCost(prior.points, route, peers, bodies) <= pathCost(points, route, peers, bodies) + EPS) points = prior.points
        paths.set(route.key, { context: route.context, points })
        segments.set(route.key, points.slice(1).map((b, i) => ({ a: points[i], b, route })))
    }
    return { signature, paths }
}

function sameEndpoint(a: ResolvedConnectorEndpoint, b: ResolvedConnectorEndpoint): boolean {
    return a.point.distanceToSquared(b.point) < EPS * EPS && a.normal.distanceToSquared(b.normal) < EPS * EPS
        && (a.bounds && b.bounds ? a.bounds.equals(b.bounds) : a.bounds === b.bounds)
}

function clearSegment(a: THREE.Vector3, b: THREE.Vector3, boxes: readonly THREE.Box3[]): boolean {
    return !boxes.some(box => Math.max(a.x, b.x) > box.min.x && Math.min(a.x, b.x) < box.max.x
        && Math.max(a.z, b.z) > box.min.z && Math.min(a.z, b.z) < box.max.z)
}

function pathCost(points: readonly THREE.Vector3[], route: Route, peers: readonly Segment[], bodies: readonly THREE.Box3[]): number {
    let cost = 0
    for (let i = 1; i < points.length; i++) {
        const a = points[i - 1], b = points[i], delta = b.clone().sub(a)
        cost += delta.length() + (Math.abs(delta.y) < EPS
            ? trafficCost(a, b, route, peers, false, i > 1 ? points[i - 2] : undefined) + spaceCost(a, b, bodies, route.context.clearance, false) : 0)
        if (i > 1 && a.clone().sub(points[i - 2]).cross(delta).lengthSq() > EPS * EPS) cost += route.context.clearance * 2
    }
    return cost
}

function placePort(endpoint: ResolvedConnectorEndpoint, point: THREE.Vector3, normal = endpoint.normal): ResolvedConnectorEndpoint {
    return Object.freeze({ ...endpoint, point, normal,
        revision: `${endpoint.nodeId}:${point.toArray()}:${normal.toArray()}` })
}

function lead(endpoint: ResolvedConnectorEndpoint, context: ConnectorRuntimeStrategyContext): THREE.Vector3 {
    const point = endpoint.point.clone().addScaledVector(endpoint.normal, context.clearance)
    point.y = Math.max(context.from.point.y, context.to.point.y) + context.elevation
    return point
}

function obstacles(context: ConnectorRuntimeStrategyContext): readonly THREE.Box3[] {
    // Endpoint boxes prevent a later detour from returning through its own source/target.
    return [...context.obstacles, ...[context.from, context.to].flatMap(endpoint =>
        endpoint.bounds ? [endpoint.bounds.clone().expandByScalar(context.clearance * 0.8)] : [])]
}

function compatible(a: Route, b: Route): boolean {
    return !!(a.record.bundleKey && a.record.bundleKey === b.record.bundleKey)
        || !!(a.context.from.nodeId && a.context.from.nodeId === b.context.from.nodeId)
        || !!(a.context.to.nodeId && a.context.to.nodeId === b.context.to.nodeId)
}

function trafficCost(a: THREE.Vector3, b: THREE.Vector3, route: Route, peers: readonly Segment[], discountReuse = true, incoming?: THREE.Vector3): number {
    let cost = 0
    const axis = Math.abs(a.x - b.x) > EPS ? 'x' : 'z', across = axis === 'x' ? 'z' : 'x'
    const length = Math.abs(b[axis] - a[axis]), clearance = route.context.clearance
    const spacing = route.context.laneSpacing ?? clearance * 0.4
    let reuse = false
    for (const peer of peers) {
        if (Math.abs(a.y - peer.a.y) > EPS || Math.abs(peer.a.y - peer.b.y) > EPS) continue
        const parallel = Math.abs(peer.a[across] - peer.b[across]) < EPS
        if (parallel) {
            const overlap = Math.min(Math.max(a[axis], b[axis]), Math.max(peer.a[axis], peer.b[axis]))
                - Math.max(Math.min(a[axis], b[axis]), Math.min(peer.a[axis], peer.b[axis]))
            if (overlap <= EPS) continue
            const distance = Math.abs(a[across] - peer.a[across])
            if (distance < spacing * 0.45) cost += overlap * 3
            else if (distance <= spacing * 2 + EPS && (spacing === 0 || (compatible(route, peer.route)
                && (b[axis] - a[axis]) * (peer.b[axis] - peer.a[axis]) > 0))) reuse = true
        } else if (a[across] > Math.min(peer.a[across], peer.b[across]) + EPS
            && a[across] < Math.max(peer.a[across], peer.b[across]) - EPS) {
            const coordinate = peer.a[axis], min = Math.min(a[axis], b[axis]), max = Math.max(a[axis], b[axis])
            // At zero spacing a turn onto a shared trunk is a junction, not a crossing.
            const crosses = spacing === 0
                ? (coordinate > min + EPS && coordinate < max - EPS)
                    || (incoming && Math.abs(a[axis] - coordinate) < EPS
                        && (incoming[axis] - coordinate) * (b[axis] - coordinate) < -EPS * EPS)
                : coordinate > min + EPS && coordinate <= max + EPS
            if (crosses) cost += clearance * 12
        }
    }
    return cost - (discountReuse && reuse ? length * 0.2 : 0)
}

/** Prefer the middle of free space and keep long runs away from front/back caption strips. */
function spaceCost(a: THREE.Vector3, b: THREE.Vector3, bodies: readonly THREE.Box3[], clearance: number, center = true, laneSpacing?: number): number {
    const axis = Math.abs(a.x - b.x) > EPS ? 'x' : 'z', across = axis === 'x' ? 'z' : 'x'
    const min = Math.min(a[axis], b[axis]), max = Math.max(a[axis], b[axis])
    const length = max - min, coordinate = a[across]
    let lower = -Infinity, upper = Infinity, cost = 0
    for (const box of bodies) {
        const overlaps = Math.min(max, box.max[axis]) > Math.max(min, box.min[axis]) + EPS
        // Collapsed lanes use one row/column center even between staggered boxes.
        if (overlaps || laneSpacing === 0) {
            if (box.max[across] <= coordinate) lower = Math.max(lower, box.max[across])
            if (box.min[across] >= coordinate) upper = Math.min(upper, box.min[across])
        }
        if (!overlaps) continue
        const depth = Math.max(clearance, (box.max.z - box.min.z) * 0.45)
        // A short perpendicular approach may cross this zone; avoid running along a title.
        if (axis === 'x' && ((coordinate < box.min.z && coordinate > box.min.z - depth)
            || (coordinate > box.max.z && coordinate < box.max.z + depth))) {
            cost += (Math.min(max, box.max.x) - Math.max(min, box.min.x)) * 3
        }
    }
    if (center && Number.isFinite(lower) && Number.isFinite(upper) && upper - lower > EPS) {
        const offset = (coordinate - (lower + upper) / 2) / ((upper - lower) / 2)
        cost += length * offset * offset
    }
    return cost
}

interface State { ix: number; iz: number; direction: number; cost: number; estimate: number; previous?: State }

function search(route: Route, xs: readonly number[], zs: readonly number[], peers: readonly Segment[], bodies: readonly THREE.Box3[]): readonly THREE.Vector3[] | undefined {
    const context = route.context, start = lead(context.from, context), end = lead(context.to, context)
    const boxes = obstacles(context)
    const clear = (a: THREE.Vector3, b: THREE.Vector3) => clearSegment(a, b, boxes)
    const finish = (points: readonly THREE.Vector3[]) => simplify([
        context.from.point, context.from.point.clone().addScaledVector(context.from.normal, context.clearance),
        ...points, context.to.point.clone().addScaledVector(context.to.normal, context.clearance), context.to.point,
    ])
    const delta = end.clone().sub(start)
    // Centering and corridor reuse must not introduce elbows into an otherwise clear straight run.
    if ((Math.abs(delta.x) < EPS || Math.abs(delta.z) < EPS)
        && context.from.normal.dot(delta) > EPS && context.to.normal.dot(delta) < -EPS
        && clear(start, end) && trafficCost(start, end, route, peers, false) <= EPS
        && spaceCost(start, end, bodies, context.clearance, false) <= EPS) return finish([start, end])
    const fromDirection = Math.abs(context.from.normal.x) > 0.5 ? 0 : 1
    const toDirection = Math.abs(context.to.normal.x) > 0.5 ? 0 : 1
    const bendCost = context.clearance * 2
    const point = (ix: number, iz: number) => new THREE.Vector3(xs[ix], start.y, zs[iz])
    const key = (ix: number, iz: number, direction: number) => (ix * zs.length + iz) * 2 + direction
    const initial = { ix: xs.indexOf(start.x), iz: zs.indexOf(start.z), direction: fromDirection, cost: 0, estimate: 0 }
    const open = new SearchQueue<State>((a, b) => a.estimate - b.estimate || a.cost - b.cost
        || a.ix - b.ix || a.iz - b.iz || a.direction - b.direction)
    open.push(initial)
    const best = new Map<number, number>()
    const spatialCosts = new Map<number, number>()
    const targetX = xs.indexOf(end.x), targetZ = zs.indexOf(end.z)
    let iterations = 0
    while (open.length && iterations++ < 12000) {
        const current = open.pop()!
        if (current.cost > (best.get(key(current.ix, current.iz, current.direction)) ?? Infinity)) continue
        const a = point(current.ix, current.iz)
        if (current.ix === targetX && current.iz === targetZ) {
            const points: THREE.Vector3[] = []
            for (let state: State | undefined = current; state; state = state.previous) points.push(point(state.ix, state.iz))
            points.reverse()
            // Keep the vertical rise separate from the face-normal clearance segment.
            return finish(points)
        }
        for (const [dx, dz, direction] of [[1, 0, 0], [-1, 0, 0], [0, 1, 1], [0, -1, 1]]) {
            const ix = current.ix + dx, iz = current.iz + dz
            if (ix < 0 || ix >= xs.length || iz < 0 || iz >= zs.length) continue
            const b = point(ix, iz)
            const length = a.distanceTo(b)
            const stateKey = key(ix, iz, direction)
            // Reuse can discount length by at most 20%; other costs are nonnegative.
            if ((best.get(stateKey) ?? Infinity) <= current.cost + length * 0.8) continue
            const edgeKey = key(Math.min(current.ix, ix), Math.min(current.iz, iz), direction)
            let spatialCost = spatialCosts.get(edgeKey)
            if (spatialCost === undefined) {
                spatialCost = clear(a, b) ? spaceCost(a, b, bodies, context.clearance, true, context.laneSpacing) : Infinity
                spatialCosts.set(edgeKey, spatialCost)
            }
            if (spatialCost === Infinity) continue
            const incoming = context.laneSpacing === 0 && current.previous ? point(current.previous.ix, current.previous.iz) : undefined
            const cost = current.cost + length + trafficCost(a, b, route, peers, true, incoming)
                + spatialCost
                + (current.direction !== direction ? bendCost : 0)
                + (ix === targetX && iz === targetZ && direction !== toDirection ? bendCost : 0)
            if ((best.get(stateKey) ?? Infinity) <= cost) continue
            best.set(stateKey, cost)
            const distance = Math.abs(end.x - b.x) + Math.abs(end.z - b.z)
            open.push({ ix, iz, direction, cost, estimate: cost + distance * 0.8, previous: current })
        }
    }
    // Leave unsupported/over-budget cases to the existing independent strategy.
    return undefined
}

function simplify(input: readonly THREE.Vector3[]): readonly THREE.Vector3[] {
    const points: THREE.Vector3[] = []
    for (const point of input) {
        const previous = points.at(-1)
        if (previous && previous.distanceToSquared(point) < EPS * EPS) continue
        while (points.length > 1) {
            const a = points[points.length - 2], b = points[points.length - 1]
            const incoming = b.clone().sub(a), outgoing = point.clone().sub(b)
            if (incoming.clone().cross(outgoing).lengthSq() > EPS * EPS || incoming.dot(outgoing) < 0) break
            points.pop()
        }
        points.push(point)
    }
    return points
}
