import { describe, it, expect, vi } from 'vitest'
import * as THREE from 'three'
import { GroupNode } from '@/lib-components/nodes/GroupNode.js'
import { Node } from '@/lib-components/nodes/Node.js'
import { Connectors } from '@/lib-components/three/connectors/connectors.js'
import { connectors, compileConnectors } from '@/lib-components/connectors/index.js'
import { resolvePort } from '@/lib-components/connectors/compiler/ports.js'
import { enclosingElementsScale } from '@/lib-components/connectors/runtime/scale.js'
import { coordinateRoutes } from '@/lib-components/connectors/strategies/coordinated.js'
import { prepareConnectorRecord } from '@/lib-components/connectors/compiler/resolver.js'
import type { Element3d } from '@/lib-components/three/element3d.js'
import type { VuetrexStage } from '@/lib-components/three/stage.js'

class EndpointNode extends Node { constructor(stage: VuetrexStage) { super(stage) } }

function harness(settings: { connectorLaneSpacing?: number } = {}) {
    const scene = new THREE.Scene(), elements = new Map<string, Element3d>()
    const stage = { scene, settings: { connectorColor: 0x26313a, ...settings }, boxDistance: 1,
        getById: (id: string) => elements.get(id),
    } as unknown as VuetrexStage
    const controller = new Connectors(stage)
    const add = (id: string, parent: THREE.Object3D = scene) => {
        const node = new EndpointNode(stage)
        node.id = id
        node.element.mesh = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1))
        node.element.mesh.userData.el = node.element
        parent.add(node.element.mesh)
        elements.set(id, node.element)
        return node.element
    }
    const dispose = () => {
        controller.clear()
        for (const element of elements.values()) {
            const mesh = element.mesh as THREE.Mesh
            mesh.geometry.dispose()
            ;(mesh.material as THREE.Material).dispose()
        }
    }
    return { scene, stage, controller, elements, add, dispose }
}

describe('route network realization', () => {
    it.each([undefined, 0, 0.1])('coordinates parallel edges across hosts at spacing %s', spacing => {
        const h = harness({ connectorLaneSpacing: spacing })
        try {
            h.add('a').mesh!.position.set(-3, 0, -2)
            h.add('b').mesh!.position.set(3, 0, 2)
            const plan = compileConnectors(connectors.edge('a', 'b', { key: 'same-key' }))
            for (const owner of ['one', 'two', 'three']) h.controller.reconcile(owner, plan)
            const paths = ['one', 'two', 'three'].map(owner => h.controller.getResolvedNetwork(owner, 'same-key')!)
            expect(h.controller.connectorDiagnostics().resolvedCount).toBe(3)
            if (spacing === 0) {
                expect(paths[1].traversals[0].points).toEqual(paths[0].traversals[0].points)
                expect(paths[2].traversals[0].points).toEqual(paths[0].traversals[0].points)
            } else {
                for (const offsets of [paths.map(path => path.from.point.z), paths.map(path => path.to[0].point.z)]) {
                    offsets.sort((a, b) => a - b)
                    expect(offsets[1] - offsets[0]).toBeCloseTo(spacing ?? 0.112)
                    expect(offsets[2] - offsets[1]).toBeCloseTo(spacing ?? 0.112)
                }
                expect(paths[1].traversals[0].points).not.toEqual(paths[0].traversals[0].points)
            }
            h.controller.removeOwner('one')
            h.controller.removeOwner('two')
            const survivor = h.controller.getResolvedNetwork('three', 'same-key')!
            expect(survivor.from.point.z).toBe(-2)
            expect(survivor.to[0].point.z).toBe(2)
            h.controller.reconcileConnections()
            expect(h.controller.getResolvedNetwork('three', 'same-key')).toBe(survivor)
        } finally { h.dispose() }
    })

    it('reuses the whole plan for unchanged spatial inputs and invalidates every routing dependency', () => {
        const h = harness()
        try {
            const a = h.add('a').mesh!, b = h.add('b').mesh!, obstacle = h.add('obstacle').mesh!
            a.position.set(-3, 0, -2); b.position.set(3, 0, 2); obstacle.position.set(10, 0, 10)
            const source = connectors.edge('a', 'b', { key: 'ab' })
            const input = (graph = source) => compileConnectors(graph).records.map(record => {
                const prepared = prepareConnectorRecord(h.stage, 'owner', record, 0)
                if (!prepared.context) throw new Error('Missing endpoint')
                return { key: record.key, record, context: prepared.context }
            })
            let plan = coordinateRoutes(input())
            const cached = coordinateRoutes(input(source.stroke({ color: '#ff0000' })), plan)
            expect(cached).toBe(plan)
            for (const change of [
                () => { obstacle.position.z++ },
                () => { a.position.z++ },
                () => { b.scale.x *= 1.1 },
                () => { h.stage.settings.connectorLaneSpacing = 0 },
            ]) {
                change()
                const next = coordinateRoutes(input(), plan)
                expect(next).not.toBe(plan)
                expect(coordinateRoutes(input(), next)).toBe(next)
                plan = next
            }
            for (const graph of [source.route({ clearance: 0.4 }), source.route({ elevation: 0.2 }),
                source.route({ fromPort: 'front' }), source.join(connectors.edge('b', 'a', { key: 'ba' })), connectors.empty()]) {
                const next = coordinateRoutes(input(graph), plan)
                expect(next).not.toBe(plan)
                expect(coordinateRoutes(input(graph), next)).toBe(next)
                plan = next
            }
        } finally { h.dispose() }
    })

    it('ignores hidden ancestor branches and reroutes when their visibility changes', () => {
        const h = harness()
        try {
            h.add('a').mesh!.position.x = -3
            h.add('b').mesh!.position.x = 3
            const parent = new THREE.Group(), nested = new THREE.Group()
            h.scene.add(parent); parent.add(nested)
            h.add('blocker', nested)
            const plan = compileConnectors(connectors.edge('a', 'b', { key: 'ab' }))
            parent.visible = false
            h.controller.reconcile('owner', plan)
            const straight = h.controller.getResolvedNetwork('owner', 'ab')!
            expect(straight.traversals[0].points).toHaveLength(2)
            parent.visible = true
            h.controller.reconcileConnections()
            expect(h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points.length).toBeGreaterThan(2)
            parent.visible = false
            h.controller.reconcileConnections()
            expect(h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points).toEqual(straight.traversals[0].points)
        } finally { h.dispose() }
    })

    it('keeps direct and orthogonal routing distinct across both world axes', () => {
        const h = harness()
        h.add('a').mesh!.position.set(-2, 0, -2)
        h.add('b').mesh!.position.set(2, 0, 2)
        const edge = connectors.edge('a', 'b', { key: 'edge' })
        h.controller.reconcile('owner', compileConnectors(edge.route({ strategy: 'direct', lane: 0 })))
        const direct = h.controller.getResolvedNetwork('owner', 'edge')!.runs[0].points
        expect(direct).toHaveLength(2)
        expect(direct[0].x).not.toBe(direct[1].x)
        expect(direct[0].z).not.toBe(direct[1].z)
        h.controller.reconcile('owner', compileConnectors(edge.route({ strategy: 'orthogonal', lane: 0 })))
        const points = h.controller.getResolvedNetwork('owner', 'edge')!.runs[0].points
        expect(points.length).toBeGreaterThan(2)
        points.slice(1).forEach((point, index) => {
            expect(point.x === points[index].x || point.z === points[index].z).toBe(true)
        })
        h.dispose()
    })

    it('orders automatic fan-in ports, separates return traffic and stays deterministic on reorder', () => {
        const h = harness()
        for (const [id, x, z] of [['a', -2, -4], ['b', 0, -4], ['c', 2, -4], ['hub', 0, 1], ['side', 4, 1]] as const) {
            h.add(id).mesh!.position.set(x, 0, z)
        }
        const edges = ['a', 'b', 'c'].map(id => connectors.edge(id, 'hub', { key: id }))
        edges.push(connectors.edge('hub', 'a', { key: 'return' }))
        edges.push(connectors.edge('side', 'hub', { key: 'side' }))
        const build = (input = edges) => compileConnectors(connectors.join(input).stroke())
        h.controller.reconcile('owner', build())
        const networks = edges.map((_, i) => h.controller.getResolvedNetwork('owner', ['a', 'b', 'c', 'return', 'side'][i])!)
        expect(networks.slice(0, 3).every(network => network.to[0].normal.z === -1)).toBe(true)
        expect(networks[4].to[0].normal.x).toBe(1)
        expect(networks[1].traversals[0].points).toHaveLength(2)
        const ports = networks.slice(0, 3).map(network => network.to[0].point.x)
        expect(ports[0]).toBeLessThan(ports[1])
        expect(ports[1]).toBeLessThan(ports[2])
        expect(new Set([...ports, networks[3].from.point.x]).size).toBe(4)
        for (const network of networks) {
            const points = network.traversals[0].points
            expect(points[0].equals(network.from.point)).toBe(true)
            expect(points.at(-1)!.equals(network.to[0].point)).toBe(true)
            points.slice(1).forEach((point, i) => {
                expect([point.x !== points[i].x, point.y !== points[i].y, point.z !== points[i].z].filter(Boolean).length).toBe(1)
            })
        }
        h.controller.reconcile('owner', build([...edges].reverse()))
        h.controller.reconcileConnections()
        for (const network of networks) expect(h.controller.getResolvedNetwork('owner', network.key)).toBe(network)
        h.dispose()
    })

    it('keeps coordinated paths clear of nodes and responds to a moving unrelated obstacle', () => {
        const h = harness()
        const parent = new GroupNode(h.stage)
        parent.element.mesh = parent.group
        parent.group.userData.el = parent.element
        h.scene.add(parent.group)
        h.add('a', parent.group).mesh!.position.set(-3, 0, 0)
        h.add('b', parent.group).mesh!.position.set(3, 0, 0)
        const obstacle = h.add('obstacle', parent.group)
        obstacle.mesh!.position.set(0, 0, 3)
        const graph = connectors.edge('a', 'b', { key: 'ab' }).stroke()
        h.controller.reconcile('owner', compileConnectors(graph))
        const before = h.controller.getResolvedNetwork('owner', 'ab')!
        obstacle.mesh!.position.z = 0
        h.scene.updateMatrixWorld(true)
        h.controller.update(obstacle)
        const after = h.controller.getResolvedNetwork('owner', 'ab')!
        expect(after).not.toBe(before)
        const box = new THREE.Box3().setFromObject(obstacle.mesh!).expandByScalar(0.27)
        after.traversals[0].points.slice(1).forEach((point, i) => {
            const previous = after.traversals[0].points[i]
            expect(Math.max(point.x, previous.x) > box.min.x && Math.min(point.x, previous.x) < box.max.x
                && Math.max(point.z, previous.z) > box.min.z && Math.min(point.z, previous.z) < box.max.z).toBe(false)
        })
        obstacle.mesh!.position.z = 3
        h.scene.updateMatrixWorld(true)
        h.controller.update(obstacle)
        expect(h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points).toHaveLength(2)
        h.dispose()
    })

    it('uses nearby parallel corridors for related traffic without hiding overlapping strokes', () => {
        const h = harness()
        for (const [id, x, z] of [['a', -4, -3], ['b', -2, -3], ['hub', 3, 3]] as const) {
            h.add(id).mesh!.position.set(x, 0, z)
        }
        h.controller.reconcile('owner', compileConnectors(connectors.join([
            connectors.edge('a', 'hub', { key: 'a' }), connectors.edge('b', 'hub', { key: 'b' }),
        ])))
        const segments = (key: string) => {
            const points = h.controller.getResolvedNetwork('owner', key)!.traversals[0].points
            return points.slice(1).map((b, i) => ({ a: points[i], b }))
        }
        const pairs = segments('a').flatMap(a => segments('b').map(b => ({ a, b })))
        const nearby = pairs.filter(({ a, b }) => {
            const axis = a.a.x !== a.b.x ? 'x' : 'z', across = axis === 'x' ? 'z' : 'x'
            const overlap = Math.min(Math.max(a.a[axis], a.b[axis]), Math.max(b.a[axis], b.b[axis]))
                - Math.max(Math.min(a.a[axis], a.b[axis]), Math.min(b.a[axis], b.b[axis]))
            const gap = Math.abs(a.a[across] - b.a[across])
            return b.a[across] === b.b[across] && overlap > 0.5 && gap > 0.01 && gap < 0.2241
        })
        expect(nearby.length).toBeGreaterThan(0)
        h.dispose()
    })

    it('centers main runs between rows and avoids the Z-minus caption strip', () => {
        const h = harness()
        for (const [id, x, z] of [['a', -2, -2], ['b', 2, 2], ['upper', 2, -2], ['lower', -2, 2]] as const) {
            h.add(id).mesh!.position.set(x, 0, z)
        }
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'ab' })
            .route({ fromPort: 'front', toPort: 'back' })))
        const points = h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points
        const horizontal = points.slice(1).map((b, i) => ({ a: points[i], b })).filter(({ a, b }) => Math.abs(a.x - b.x) > 1)
        expect(horizontal.length).toBeGreaterThan(0)
        horizontal.forEach(({ a, b }) => {
            expect(a.z).toBeCloseTo(0)
            expect(b.z).toBeCloseTo(0)
        })
        h.dispose()
    })

    it('leaves room on both Z sides of a blocking box instead of hugging its caption area', () => {
        const h = harness()
        h.add('a').mesh!.position.set(-3, 0, 0)
        h.add('b').mesh!.position.set(3, 0, 0)
        h.add('blocker')
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'ab' })))
        const points = h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points
        const acrossBlocker = points.slice(1).map((b, i) => ({ a: points[i], b }))
            .filter(({ a, b }) => Math.min(a.x, b.x) < 0.5 && Math.max(a.x, b.x) > -0.5 && a.z === b.z)
        expect(acrossBlocker.length).toBeGreaterThan(0)
        acrossBlocker.forEach(({ a }) => expect(Math.abs(a.z)).toBeGreaterThanOrEqual(0.95))
        h.dispose()
    })

    it('keeps a clear straight route even when the corridor center is slightly offset', () => {
        const h = harness()
        h.add('a').mesh!.position.set(-30, 0, 0.8)
        h.add('b').mesh!.position.set(30, 0, 0.8)
        for (const [id, z] of [['upper', -2], ['lower', 2]] as const) {
            const wall = h.add(id).mesh!
            wall.position.z = z
            wall.scale.x = 50
        }
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'ab' })))
        expect(h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points).toHaveLength(2)
        h.dispose()
    })

    it('counts bends at the endpoint leads and uses one elbow when that is sufficient', () => {
        const h = harness()
        h.add('a').mesh!.position.set(-2, 0, -2)
        h.add('b').mesh!.position.set(2, 0, 2)
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'ab' })
            .route({ fromPort: 'right', toPort: 'back' })))
        expect(h.controller.getResolvedNetwork('owner', 'ab')!.traversals[0].points).toHaveLength(3)
        h.dispose()
    })

    it('preserves an unchanged lower route when the top row grows from four to five boxes', () => {
        const h = harness()
        for (const [id, x, z] of [['b1', -3, -2], ['b2', -1, -2], ['b3', 1, -2], ['b4', 3, -2],
            ['c1', -2, 0], ['c2', 0, 0], ['c3', 2, 0], ['d1', 0, 2.2]] as const) h.add(id).mesh!.position.set(x, 0, z)
        const build = (count: number) => {
            for (let i = 0; i < count; i++) {
                const element = h.elements.get('a' + i) ?? h.add('a' + i)
                element.mesh!.position.set(i * 2 - count + 1, 0, -4)
            }
            const edges = Array.from({ length: count }, (_, i) => connectors.edge('a' + i, 'b2', { key: 'a' + i + ':b2' }))
            edges.push(...[['b2', 'a0'], ['b3', 'b2'], ['c2', 'b3'], ['d1', 'c2']]
                .map(([a, b]) => connectors.edge(a, b, { key: a + ':' + b })))
            return compileConnectors(connectors.join(edges))
        }
        h.controller.reconcile('owner', build(4))
        const before = h.controller.getResolvedNetwork('owner', 'c2:b3')!
        h.controller.reconcile('owner', build(5))
        expect(h.controller.getResolvedNetwork('owner', 'c2:b3')).toBe(before)
        h.dispose()
    })

    it.each([0, 0.05, 0.2])('uses global automatic lane spacing %s', spacing => {
        const h = harness({ connectorLaneSpacing: spacing })
        h.add('a').mesh!.position.set(-3, 0, 0)
        h.add('b').mesh!.position.set(3, 0, 0)
        h.controller.reconcile('owner', compileConnectors(connectors.join([
            connectors.edge('a', 'b', { key: 'first' }), connectors.edge('a', 'b', { key: 'second' }),
        ])))
        const first = h.controller.getResolvedNetwork('owner', 'first')!
        const second = h.controller.getResolvedNetwork('owner', 'second')!
        expect(second.from.point.z - first.from.point.z).toBeCloseTo(spacing)
        expect(second.to[0].point.z - first.to[0].point.z).toBeCloseTo(spacing)
        expect(first.traversals[0].points).toHaveLength(2)
        expect(second.traversals[0].points).toHaveLength(2)
        if (spacing === 0) expect(second.traversals[0].points).toEqual(first.traversals[0].points)
        h.dispose()
    })

    it('shares bent routes in both directions at zero spacing, including a three-source fan-in', () => {
        const h = harness({ connectorLaneSpacing: 0 })
        for (const [id, x, z] of [['a0', -2, -4], ['a1', 0, -4], ['a2', 2, -4], ['b1', -3, -2],
            ['b2', -1, -2], ['b3', 1, -2], ['b4', 3, -2], ['c1', -2, 0], ['c2', 0, 0], ['c3', 2, 0], ['d1', 0, 2.2]] as const) {
            h.add(id).mesh!.position.set(x, 0, z)
        }
        const edges = [['a0', 'b2'], ['a1', 'b2'], ['a2', 'b2'], ['b2', 'a0'], ['b3', 'b2'], ['c2', 'b3'], ['d1', 'c2']]
        h.controller.reconcile('owner', compileConnectors(connectors.join(edges.map(([a, b]) => connectors.edge(a, b, { key: a + ':' + b })))))
        const forward = h.controller.getResolvedNetwork('owner', 'a0:b2')!.traversals[0].points
        const reverse = h.controller.getResolvedNetwork('owner', 'b2:a0')!.traversals[0].points
        expect(forward.length).toBeGreaterThan(2)
        expect(reverse).toEqual([...forward].reverse())
        h.controller.reconcileConnections()
        expect(h.controller.getResolvedNetwork('owner', 'a0:b2')!.traversals[0].points).toEqual(forward)
        expect(h.controller.getResolvedNetwork('owner', 'b2:a0')!.traversals[0].points).toEqual(reverse)
        h.dispose()
    })

    it.each([2, 3, 4, 5])('keeps %s zero-spacing fan-in routes on one middle corridor while the hidden row toggles', count => {
        const h = harness({ connectorLaneSpacing: 0 })
        const parent = new GroupNode(h.stage)
        parent.element.mesh = parent.group
        parent.group.userData.el = parent.element
        h.scene.add(parent.group)
        for (let i = 0; i < count; i++) h.add('a' + i, parent.group).mesh!.position.set(i * 2 - count + 1, 0, -3.1)
        for (const [id, x, z] of [['b1', -3, -1.1], ['b2', -1, -1.1], ['b3', 1, -1.1], ['b4', 3, -1.1],
            ['c1', -2, 0.9], ['c2', 0, 0.9], ['c3', 2, 0.9], ['d1', 0, 3]] as const) h.add(id, parent.group).mesh!.position.set(x, 0, z)
        const extra = h.add('e1', parent.group).mesh!
        extra.position.z = 5.1
        for (const visible of [false, true, false, true]) {
            if (visible) parent.group.add(extra)
            else extra.removeFromParent()
            // Adding a row recenters the existing layer, as it does in TabA.
            parent.group.position.z = visible ? -1 : 0
            h.scene.updateMatrixWorld(true)
            const edges = Array.from({ length: count }, (_, i) => connectors.edge('a' + i, 'b2', { key: 'a' + i + ':b2' }))
            edges.push(...[['b2', 'a0'], ['b3', 'b2'], ['c2', 'b3'], ['d1', 'c2'], ...(visible ? [['e1', 'd1']] : [])]
                .map(([a, b]) => connectors.edge(a, b, { key: a + ':' + b })))
            h.controller.reconcile('owner', compileConnectors(connectors.join(edges)))
            for (let i = 0; i < count; i++) {
                const points = h.controller.getResolvedNetwork('owner', 'a' + i + ':b2')!.traversals[0].points
                const horizontal = points.slice(1).filter((point, j) => Math.abs(point.x - points[j].x) > 0.01)
                if (Math.abs(points[0].x - points.at(-1)!.x) < 1e-7) expect(points).toHaveLength(2)
                else {
                    expect(horizontal.length).toBeGreaterThan(0)
                    horizontal.forEach(point => expect(point.z).toBeCloseTo(visible ? -3.1 : -2.1))
                }
            }
            const forward = h.controller.getResolvedNetwork('owner', 'a0:b2')!.traversals[0].points
            expect(h.controller.getResolvedNetwork('owner', 'b2:a0')!.traversals[0].points).toEqual([...forward].reverse())
        }
        h.dispose()
    })

    it('collapses existing lanes when the stage spacing is changed and routes are reconciled', () => {
        const h = harness({ connectorLaneSpacing: 0.1 })
        h.add('a').mesh!.position.set(-3, 0, 0)
        h.add('b').mesh!.position.set(3, 0, 0)
        h.controller.reconcile('owner', compileConnectors(connectors.join([
            connectors.edge('a', 'b', { key: 'first' }), connectors.edge('a', 'b', { key: 'second' }),
            connectors.edge('b', 'a', { key: 'return' }),
        ])))
        h.stage.settings.connectorLaneSpacing = 0
        h.controller.reconcileConnections()
        const points = h.controller.getResolvedNetwork('owner', 'first')!.traversals[0].points
        expect(h.controller.getResolvedNetwork('owner', 'second')!.traversals[0].points).toEqual(points)
        expect(h.controller.getResolvedNetwork('owner', 'return')!.traversals[0].points).toEqual([...points].reverse())
        h.dispose()
    })

    it('also collapses automatic direct lanes while preserving explicit numeric lanes', () => {
        const h = harness({ connectorLaneSpacing: 0 })
        h.add('a').mesh!.position.set(-3, 0, 0)
        h.add('b').mesh!.position.set(3, 0, 0)
        h.controller.reconcile('owner', compileConnectors(connectors.join([
            connectors.edge('a', 'b', { key: 'first' }), connectors.edge('a', 'b', { key: 'second' }),
            connectors.edge('a', 'b', { key: 'fixed' }).route({ lane: 1 }),
        ]).route({ strategy: 'direct' })))
        expect(h.controller.getResolvedNetwork('owner', 'first')!.traversals[0].points).toHaveLength(2)
        expect(h.controller.getResolvedNetwork('owner', 'second')!.traversals[0].points).toHaveLength(2)
        expect(h.controller.getResolvedNetwork('owner', 'fixed')!.traversals[0].points.some(point => Math.abs(point.z) > 0.1)).toBe(true)
        h.dispose()
    })

    it.each([-1, NaN, Infinity])('rejects invalid global lane spacing %s', spacing => {
        const h = harness({ connectorLaneSpacing: spacing })
        expect(() => h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b'))))
            .toThrow('connectorLaneSpacing must be a finite nonnegative number.')
        h.dispose()
    })

    it('retains fixed face ports and numeric lanes and cleans up removed coordinated records', () => {
        const h = harness()
        h.add('a').mesh!.position.set(-2, 0, -3)
        h.add('b').mesh!.position.set(2, 0, -3)
        h.add('hub')
        const fixed = connectors.edge('a', 'hub', { key: 'fixed' }).route({ fromPort: 'front', toPort: 'back' })
        const automatic = connectors.edge('b', 'hub', { key: 'auto' })
        h.controller.reconcile('owner', compileConnectors(fixed.join(automatic)))
        expect(h.controller.getResolvedNetwork('owner', 'fixed')!.to[0].point.x).toBe(0)
        h.controller.reconcile('owner', compileConnectors(fixed.route({ lane: 0 })))
        expect(h.controller.getResolvedNetwork('owner', 'auto')).toBeUndefined()
        expect(h.controller.getResolvedNetwork('owner', 'fixed')!.from.point.x).toBe(-2)
        h.controller.reconcile('owner', compileConnectors(connectors.empty()))
        expect(h.controller.connectorDiagnostics().resolvedCount).toBe(0)
        h.dispose()
    })

    it('reduces route intersections compared with independent routing', () => {
        const h = harness()
        const positions = [[-4, 4], [0, -2], [2, -2], [2, -4], [-4, 0], [-4, -6], [4, 0], [-2, 0]]
        positions.forEach(([x, z], i) => h.add(String(i)).mesh!.position.set(x, 0, z))
        const source = connectors.join([0, 2, 4, 6].map(i => connectors.edge(String(i), String(i + 1), { key: String(i) })))
        const paths = () => [0, 2, 4, 6].map(i => h.controller.getResolvedNetwork('owner', String(i))!.traversals[0].points)
        const count = (paths: readonly (readonly THREE.Vector3[])[]) => {
            let n = 0
            for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) {
                for (let a = 1; a < paths[i].length; a++) for (let b = 1; b < paths[j].length; b++) {
                    const p = paths[i][a - 1], q = paths[i][a], r = paths[j][b - 1], s = paths[j][b]
                    const cross = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => (b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
                    if (cross(p,q,r)*cross(p,q,s) < -1e-9 && cross(r,s,p)*cross(r,s,q) < -1e-9) n++
                    else if (Math.abs(cross(p,q,r)) < 1e-9 && Math.abs(cross(p,q,s)) < 1e-9) {
                        const axis = Math.abs(q.x-p.x) > 1e-7 ? 'x' : 'z'
                        if (Math.min(Math.max(p[axis],q[axis]), Math.max(r[axis],s[axis])) > Math.max(Math.min(p[axis],q[axis]), Math.min(r[axis],s[axis])) + 1e-7) n++
                    }
                }
            }
            return n
        }
        h.controller.reconcile('owner', compileConnectors(source.route({ lane: 0 })))
        expect(count(paths())).toBeGreaterThan(0)
        h.controller.reconcile('owner', compileConnectors(source))
        expect(count(paths())).toBe(0)
        h.dispose()
    })

    it('uses stage color and removes zero-opacity strokes without leaving depth-writing meshes', () => {
        const h = harness()
        const graph = connectors.edge({ position: [0, 0, 0] }, { position: [2, 0, 1] }, { key: 'edge' })
        h.controller.reconcile('owner', compileConnectors(graph.stroke()))
        const group = h.scene.getObjectByName('vx-connector-strokes')!
        const mesh = group.children[0] as THREE.Mesh
        expect((mesh.material as THREE.MeshBasicMaterial).color.getHex()).toBe(0x26313a)
        const disposeGeometry = vi.spyOn(mesh.geometry, 'dispose')
        const disposeMaterial = vi.spyOn(mesh.material as THREE.Material, 'dispose')
        h.controller.reconcile('owner', compileConnectors(graph.stroke({ opacity: 0 })))
        expect(group.children).toHaveLength(0)
        expect(disposeGeometry).toHaveBeenCalledOnce()
        expect(disposeMaterial).toHaveBeenCalledOnce()
        h.controller.reconcile('owner', compileConnectors(graph.stroke()))
        expect(group.children).toHaveLength(1)
        h.dispose()
    })

    it.each([0.012, 0.05, 0.2])('ends a width-%s shaft at the arrow base instead of exposing its square cap', width => {
        const h = harness()
        const graph = connectors.edge({ position: [0, 1, 0] }, { position: [4, 1, 0] }, { key: 'arrow' })
            .route({ strategy: 'direct' })
        h.controller.reconcile('owner', compileConnectors(graph.stroke({ width: 0.01, markerEnd: 'arrow' })))
        const network = h.controller.getResolvedNetwork('owner', 'arrow')!
        h.controller.reconcile('owner', compileConnectors(graph.stroke({ width, offset: 0.04, markerEnd: 'arrow' })))
        expect(h.controller.getResolvedNetwork('owner', 'arrow')).toBe(network)
        const mesh = h.scene.getObjectByName('vx-connector-owner-arrow') as THREE.Mesh
        const positions = mesh.geometry.getAttribute('position')
        const tipIndex = positions.count - 3
        const baseX = positions.getX(tipIndex + 1)
        expect(positions.getX(tipIndex)).toBeCloseTo(4)
        expect(positions.getY(tipIndex)).toBeCloseTo(1.04)
        const shaftXs = Array.from({ length: tipIndex }, (_, i) => positions.getX(i))
        expect(Math.max(...shaftXs)).toBeCloseTo(baseX)
        // A ray just outside the taper must miss, even though it lies inside the shaft's old square cap.
        mesh.updateMatrixWorld(true)
        const ray = new THREE.Raycaster(new THREE.Vector3(4 - width * 0.1, 2, width * 0.4), new THREE.Vector3(0, -1, 0))
        expect(ray.intersectObject(mesh)).toHaveLength(0)
        expect(network.traversals[0].points.at(-1)!.x).toBe(4)
        h.dispose()
    })

    it.each([[0, 4, 0], [2, 3, 4]])('joins the arrow and shaft in the same plane toward (%s, %s, %s)', (x, y, z) => {
        const h = harness()
        h.controller.reconcile('owner', compileConnectors(connectors
            .edge({ position: [0, 1, 0] }, { position: [x, y, z] }, { key: 'spatial' })
            .route({ strategy: 'direct' }).stroke({ width: 0.15, markerEnd: 'arrow' })))
        const mesh = h.scene.getObjectByName('vx-connector-owner-spatial') as THREE.Mesh
        const positions = mesh.geometry.getAttribute('position')
        const point = (i: number) => new THREE.Vector3().fromBufferAttribute(positions, i)
        const arrow = positions.count - 3
        const shaftEnd = point(2).add(point(5)).multiplyScalar(0.5)
        const arrowBase = point(arrow + 1).add(point(arrow + 2)).multiplyScalar(0.5)
        expect(shaftEnd.distanceTo(arrowBase)).toBeLessThan(1e-6)
        const shaftNormal = point(1).sub(point(0)).cross(point(2).sub(point(0))).normalize()
        const arrowNormal = point(arrow + 1).sub(point(arrow)).cross(point(arrow + 2).sub(point(arrow))).normalize()
        expect(Math.abs(shaftNormal.dot(arrowNormal))).toBeCloseTo(1)
        h.dispose()
    })

    it.each([false, [0.6, 0.4], [0.4, 0.6]] as const)('fills wide bends only where visible shaft segments meet (dash %s)', dash => {
        const h = harness()
        try {
            h.controller.reconcile('owner', compileConnectors(connectors
                .edge({ position: [0, 1, 0] }, { position: [1.5, 1, 2] }, { key: 'bend' })
                .route({ strategy: 'manual', waypoints: [[1.5, 1, 0]] })
                .stroke({ width: 0.2, offset: 0.04, dash, markerEnd: 'none' })))
            const mesh = h.scene.getObjectByName('vx-connector-owner-bend') as THREE.Mesh
            mesh.updateMatrixWorld(true)
            // Outside both square-ended ribbons, but inside a width-matched round join.
            const ray = new THREE.Raycaster(new THREE.Vector3(1.55, 2, -0.05), new THREE.Vector3(0, -1, 0))
            const hits = ray.intersectObject(mesh)
            if (dash && dash[0] === 0.4) expect(hits).toHaveLength(0)
            else {
                expect(hits.length).toBeGreaterThan(0)
                expect(hits[0].point.y).toBeCloseTo(1.04)
            }
            expect(h.scene.getObjectByName('vx-connector-strokes')!.children).toHaveLength(1)
            expect(h.controller.getResolvedNetwork('owner', 'bend')!.traversals[0].points).toHaveLength(3)
        } finally { h.dispose() }
    })

    it('trims both arrows across short terminal segments without shifting existing dash spans', () => {
        const h = harness()
        h.controller.reconcile('owner', compileConnectors(connectors
            .edge({ position: [0, 1, 0] }, { position: [4, 1, 0] }, { key: 'dashed' })
            .route({ strategy: 'manual', waypoints: [[3.9, 1, 0]] })
            .stroke({ width: 0.2, dash: [0.15, 0.1], markerStart: 'arrow', markerEnd: 'arrow' })))
        const mesh = h.scene.getObjectByName('vx-connector-owner-dashed') as THREE.Mesh
        const positions = mesh.geometry.getAttribute('position')
        const shaftXs = Array.from({ length: positions.count - 6 }, (_, i) => positions.getX(i))
        expect(Math.min(...shaftXs)).toBeCloseTo(0.5)
        expect(Math.max(...shaftXs)).toBeCloseTo(3.6)
        expect(positions.getX(positions.count - 6)).toBeCloseTo(0)
        expect(positions.getX(positions.count - 3)).toBeCloseTo(4)
        h.dispose()
    })

    it('keeps the default shaft visible edge-on without widening it in plan', () => {
        const h = harness()
        try {
            const graph = connectors.edge({ position: [0, 1, 0] }, { position: [4, 1, 0] }, { key: 'thin' })
                .route({ strategy: 'direct' })
            h.controller.reconcile('owner', compileConnectors(graph))
            const mesh = h.scene.getObjectByName('vx-connector-owner-thin') as THREE.Mesh
            mesh.updateMatrixWorld(true)
            const hits = (dy: number) => new THREE.Raycaster(
                new THREE.Vector3(2, 1 + dy, 1), new THREE.Vector3(0, 0, -1),
            ).intersectObject(mesh)
            expect(hits(0.002)).not.toHaveLength(0)
            expect(hits(0.008)).toHaveLength(0)
            const outside = new THREE.Raycaster(new THREE.Vector3(2, 2, 0.008), new THREE.Vector3(0, -1, 0))
            expect(outside.intersectObject(mesh)).toHaveLength(0)
        } finally { h.dispose() }
    })

    it('omits the shaft on a route shorter than its arrow and leaves unmarked ends intact', () => {
        const h = harness()
        const graph = connectors.edge({ position: [0, 1, 0] }, { position: [0.05, 1, 0] }, { key: 'short' })
            .route({ strategy: 'direct' })
        h.controller.reconcile('owner', compileConnectors(graph.stroke({ width: 0.1, markerEnd: 'arrow' })))
        const arrow = h.scene.getObjectByName('vx-connector-owner-short') as THREE.Mesh
        expect(arrow.geometry.getAttribute('position').count).toBe(3)
        h.controller.reconcile('owner', compileConnectors(graph.stroke({ width: 0.1, markerEnd: false })))
        const plain = h.scene.getObjectByName('vx-connector-owner-short') as THREE.Mesh
        const positions = plain.geometry.getAttribute('position')
        expect(positions.count).toBe(12)
        expect(Math.max(...Array.from({ length: positions.count }, (_, i) => positions.getX(i)))).toBeCloseTo(0.05)
        h.dispose()
    })

    it('preserves parallel owners and recenters the surviving automatic lane', () => {
        const h = harness()
        h.add('a').mesh!.position.x = -2
        h.add('b').mesh!.position.x = 2
        const graph = connectors.edge('a', 'b', { key: 'edge' }).route({ strategy: 'direct' })
        h.controller.reconcile('first', compileConnectors(graph))
        h.controller.reconcile('second', compileConnectors(graph))
        expect(h.controller.connectorDiagnostics().resolvedCount).toBe(2)
        const before = h.controller.getResolvedNetwork('second', 'edge')!
        h.controller.removeOwner('first')
        expect(h.controller.connectorDiagnostics().resolvedCount).toBe(1)
        expect(h.controller.getResolvedNetwork('second', 'edge')!.routeSignature).not.toBe(before.routeSignature)
        h.dispose()
    })

    it('retargets an owner and retains declarations while endpoints disappear and reappear', () => {
        const h = harness()
        h.add('a'); h.add('b')
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'edge' })))
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'later', { key: 'edge' })))
        expect(h.controller.connectorDiagnostics().unresolvedCount).toBe(1)
        const later = h.add('later')
        h.controller.reconcileConnections()
        expect(h.controller.getResolvedNetwork('owner', 'edge')!.to[0].nodeId).toBe('later')
        h.controller.remove(later)
        h.elements.delete('later')
        expect(h.controller.connectorDiagnostics().unresolvedCount).toBe(1)
        h.elements.set('later', later)
        h.controller.reconcileConnections()
        expect(h.controller.connectorDiagnostics().resolvedCount).toBe(1)
        h.dispose()
    })

    it('resolves named and normalized ports from nested world bounds', () => {
        const h = harness(), parent = new THREE.Group()
        parent.position.set(4, 0, -3)
        parent.scale.set(2, 1.5, 0.5)
        h.scene.add(parent)
        const endpoint = h.add('nested', parent)
        endpoint.mesh!.position.set(1, 1, 2)
        const right = resolvePort(endpoint, 'right', new THREE.Vector3(20, 0, 0))
        expect(right.point.x).toBeCloseTo(right.bounds.max.x)
        expect(right.normal.toArray()).toEqual([1, 0, 0])
        const normalized = resolvePort(endpoint, { x: 0, y: 1, z: 0.25 }, new THREE.Vector3())
        expect(normalized.point.x).toBeCloseTo(normalized.bounds.min.x)
        expect(normalized.point.y).toBeCloseTo(normalized.bounds.max.y)
        expect(normalized.point.z).toBeCloseTo(THREE.MathUtils.lerp(normalized.bounds.min.z, normalized.bounds.max.z, 0.25))
        h.dispose()
    })

    it.each(['bezier', 'spline'])('creates elevated %s routes between edge ports', strategy => {
        const h = harness()
        h.add('a').mesh!.position.set(-2, 0, -1)
        h.add('b').mesh!.position.set(2, 0, 1)
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'edge' }).route({
            strategy, fromPort: 'right', toPort: 'left', elevation: 1, lane: 1, clearance: 0.3,
        })))
        const points = h.controller.getResolvedNetwork('owner', 'edge')!.traversals[0].points
        expect(points.length).toBeGreaterThan(10)
        expect(points[0].x).toBeCloseTo(-1.5)
        expect(points.at(-1)!.x).toBeCloseTo(1.5)
        expect(Math.max(...points.map(point => point.y))).toBeGreaterThan(0.8)
        h.dispose()
    })

    it('splits a bus trunk into shared runs and one traversal per target', () => {
        const h = harness()
        h.add('gateway').mesh!.position.x = -3
        for (const [index, id] of ['auth', 'catalog', 'orders'].entries()) h.add(id).mesh!.position.set(2, 0, index * 2 - 2)
        h.controller.reconcile('owner', compileConnectors(connectors.bus('gateway', ['auth', 'catalog', 'orders'], { key: 'bus' })
            .route({ fromPort: 'right', toPort: 'left', elevation: 0.4, clearance: 0.25 })))
        const network = h.controller.getResolvedNetwork('owner', 'bus')!
        expect(network.runs.filter(run => run.role === 'trunk')).toHaveLength(2)
        expect(network.traversals).toHaveLength(3)
        expect(h.controller.getConnectionPorts().filter(port => port.role === 'to')).toHaveLength(3)
        h.dispose()
    })

    it('updates the enclosing scale after a common parent scales', () => {
        const h = harness(), parent = new THREE.Group()
        parent.scale.setScalar(0.1)
        h.scene.add(parent)
        const a = h.add('a', parent), b = h.add('b', parent)
        h.scene.updateMatrixWorld(true)
        expect(enclosingElementsScale([a, b])).toBeCloseTo(0.1)
        h.controller.reconcile('owner', compileConnectors(connectors.edge('a', 'b', { key: 'edge' })))
        expect(h.controller.getResolvedNetwork('owner', 'edge')!.scale).toBeCloseTo(0.1)
        parent.scale.setScalar(0.05)
        h.scene.updateMatrixWorld(true)
        h.controller.update({ mesh: parent } as unknown as Element3d)
        expect(h.controller.getResolvedNetwork('owner', 'edge')!.scale).toBeCloseTo(0.05)
        h.dispose()
    })
})
