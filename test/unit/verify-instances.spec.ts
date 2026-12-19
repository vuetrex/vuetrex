import { bindSceneErrors } from '@/lib-components/diagnostics/sceneErrors.js'
import * as THREE from 'three'
import { nextTick, reactive, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import { GroupNode } from '@/lib-components/nodes/GroupNode.js'
import {
    InstanceNode,
    type InstanceEncoding,
} from '@/lib-components/nodes/InstanceNode.js'
import { types } from '@/lib-components/nodes/types.js'
import { VuetrexStage, type VxMouseEvent } from '@/lib-components/three/stage.js'

interface Item {
    id: string
    x: number
    color: number
}

function fixture() {
    const scene = new THREE.Scene()
    const connectors = {
        update: vi.fn(),
        remove: vi.fn(() => []),
    }
    const stage = {
        boxRadius: 1,
        boxDistance: 1,
        gap: 1,
        createElementMaterial: () => new THREE.MeshStandardMaterial({ color: 0xffffff }),
        getScene: () => scene,
        connectors,
    } as unknown as VuetrexStage
    const parent = new GroupNode(stage)
    const node = new InstanceNode<Item>(stage)
    parent.appendChild(node)
    return { node, parent, scene, connectors }
}

const encoding: InstanceEncoding<Item> = {
    transform(item) {
        return new THREE.Matrix4().makeTranslation(item.x, 0.5, 0)
    },
    color: item => item.color,
}

describe('InstanceNode', () => {
    it('updates only the selected colours and preserves pending ranges across flushes', async () => {
        const { node, connectors } = fixture()
        const items = Array.from({ length: 625 }, (_, i) => ({ id: String(i), x: i / 10, color: 0x123456 }))
        const select = (index: number) => node.setStateValue('items',
            items.map((item, i) => i === index ? { ...item, color: 0xff0000 } : item))
        node.setStateValue('encoding', encoding)
        select(1)
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const matrix = vi.spyOn(mesh, 'setMatrixAt')
        const color = vi.spyOn(mesh, 'setColorAt')
        const box = vi.spyOn(mesh, 'computeBoundingBox')
        const sphere = vi.spyOn(mesh, 'computeBoundingSphere')
        connectors.update.mockClear()
        select(2)
        await nextTick()
        expect(color).toHaveBeenCalledTimes(2)
        expect(mesh.instanceColor!.updateRanges).toEqual([{ start: 3, count: 6 }])
        select(20)
        await nextTick()
        select(20)
        await nextTick()
        expect(color).toHaveBeenCalledTimes(4)
        expect(mesh.instanceColor!.updateRanges).toContainEqual({ start: 60, count: 3 })
        expect(matrix).not.toHaveBeenCalled()
        expect(box).not.toHaveBeenCalled()
        expect(sphere).not.toHaveBeenCalled()
        expect(connectors.update).not.toHaveBeenCalled()
        node.setStateValue('items', items.map((item, i) => ({
            ...item, x: (624 - i) / 10, color: i === 20 ? 0xff0000 : item.color,
        })))
        await nextTick()
        expect(matrix).toHaveBeenCalledTimes(624)
        expect(color).toHaveBeenCalledTimes(4)
        expect(box).toHaveBeenCalledTimes(1)
        expect(sphere).toHaveBeenCalledTimes(1)
        node.onRemoved()
    })

    it.each(['matrix', 'elements'])('tracks in-place edits to reactive %s', async target => {
        const { node } = fixture()
        const raw = { id: 'a', matrix: new THREE.Matrix4() }
        const item = target === 'matrix' ? reactive(raw) : raw
        if (target === 'elements') raw.matrix.elements = reactive(raw.matrix.elements)
        node.setStateValue('items', [item])
        node.setStateValue('encoding', {
            transform: row => row.matrix,
            color: () => 0xffffff,
        } satisfies InstanceEncoding<typeof raw>)
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const writes = vi.spyOn(mesh, 'setMatrixAt')
        const colors = vi.spyOn(mesh, 'setColorAt')
        item.matrix.setPosition(4, 0, 0)
        await nextTick()
        expect(mesh.instanceMatrix.array[12]).toBe(4)
        expect(writes).toHaveBeenCalledOnce()
        expect(colors).not.toHaveBeenCalled()
        node.onRemoved()
    })

    it('preserves buffers, picking and attachment until all channels succeed', async () => {
        const { node, parent } = fixture()
        const report = vi.fn()
        bindSceneErrors(node, 'vx-instances', report)
        const item = reactive({ id: 'a', x: 1, color: 0xffffff })
        const bad = ref('')
        node.setStateValue('items', [item])
        node.setStateValue('encoding', { ...encoding, color(row: Item) {
            if (bad.value === row.id) throw new Error('invalid metric')
            return row.color
        } })
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const dispose = vi.spyOn(mesh, 'dispose')
        const version = mesh.instanceMatrix.version
        const before = mesh.instanceMatrix.array.slice()
        item.x = 4
        bad.value = 'a'
        await nextTick()
        const unchanged = mesh.instanceMatrix.array.slice()
        expect(mesh.instanceMatrix.version).toBe(version)
        bad.value = 'b'
        node.setStateValue('items', [item, { ...item, id: 'b' }])
        await nextTick()
        expect(report).toHaveBeenCalled()
        expect(parent.group.children[0]).toBe(mesh)
        expect(dispose).not.toHaveBeenCalled()
        expect(node.instanceHitAt(1)).toBeUndefined()
        expect(unchanged).toEqual(before)
        bad.value = ''
        await nextTick()
        expect(dispose).toHaveBeenCalledOnce()
        expect(node.instanceHitAt(1)?.id).toBe('b')
        expect((node.element.mesh as THREE.InstancedMesh).instanceMatrix.array[12]).toBe(4)
        node.onRemoved()
    })

    it('limits sparse metric work and isolates channels', async () => {
        const { node } = fixture()
        const n = 50000
        const items = Array.from({ length: n }, (_, i) => reactive({ id: String(i), x: i, color: 0xffffff }))
        let transforms = 0, colors = 0, keys = 0, visibility = 0, effects = 0
        node.setStateValue('items', items)
        node.setStateValue('keyBy', (item: Item) => { keys++; return item.id })
        node.setStateValue('encoding', {
            transform(item) { transforms++; return encoding.transform(item, 0) },
            color(item) { colors++; return item.color },
            visible() { visibility++; return true },
            effects() { effects++; return {} },
        } satisfies InstanceEncoding<Item>)
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const writes = vi.spyOn(mesh, 'setColorAt')
        transforms = colors = keys = visibility = effects = 0
        for (let i = 0; i < 30; i++) items[i * 1000].color = 0xff0000
        await nextTick()
        expect(writes).toHaveBeenCalledTimes(30)
        expect({ transforms, keys, visibility, effects }).toEqual({ transforms: 0, keys: 0, visibility: 0, effects: 0 })
        expect(colors).toBeLessThanOrEqual(30 * 32)
        expect(colors).toBeGreaterThanOrEqual(30)
        node.onRemoved()
    })

    it('limits keyed selection to two blocks even when the selected rows are far apart', async () => {
        const { node } = fixture()
        const selected = reactive(new Set(['313']))
        const items = Array.from({ length: 625 }, (_, i) => ({ id: String(i), x: i, color: 0xffffff }))
        const color = vi.fn((item: Item) => selected.has(item.id) ? 0xff591f : item.color)
        node.setStateValue('items', items)
        node.setStateValue('encoding', { ...encoding, color })
        node.syncWithThree()
        await nextTick()
        color.mockClear()
        selected.delete('313')
        selected.add('25')
        await nextTick()
        expect(color).toHaveBeenCalledTimes(64)
        node.onRemoved()
    })

    it('tracks shared selection, local transforms and dynamic dependencies independently', async () => {
        const { node } = fixture()
        const selected = ref('0')
        const items = reactive(Array.from({ length: 96 }, (_, i) => ({ id: String(i), x: i, color: 0x112233 })))
        const transform = vi.fn(encoding.transform)
        const color = vi.fn((item: Item) => selected.value === item.id ? 0xff0000 : item.color)
        node.setStateValue('items', items)
        node.setStateValue('encoding', { transform, color })
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const writes = vi.spyOn(mesh, 'setColorAt')
        transform.mockClear()
        color.mockClear()
        items[0].color = 0x00ff00
        await nextTick()
        expect(color).not.toHaveBeenCalled()
        selected.value = '95'
        await nextTick()
        expect(transform).not.toHaveBeenCalled()
        expect(writes).toHaveBeenCalledTimes(2)
        const actual = new THREE.Color()
        mesh.getColorAt(0, actual)
        expect(actual.getHex()).toBe(0x00ff00)
        color.mockClear()
        items[2].x = 211
        items[3].x = 210
        await nextTick()
        expect(transform).toHaveBeenCalledTimes(32)
        expect(color).not.toHaveBeenCalled()
        expect(node.measuredSize.value.x).toBe(212)
        items.reverse()
        await nextTick()
        expect(node.instanceHitAt(2)?.item).toBe(items[93])
        color.mockClear()
        items[93].color = 0xabcdef
        await nextTick()
        expect(color).toHaveBeenCalledTimes(32)
        mesh.getColorAt(2, actual)
        expect(actual.getHex()).toBe(0xabcdef)
        node.onRemoved()
        color.mockClear()
        selected.value = '4'
        await nextTick()
        expect(color).not.toHaveBeenCalled()
    })

    it('is registered as the vx-instances built-in', () => {
        expect(types['vx-instances']).toBe(InstanceNode)
    })

    it('realizes semantic items as one InstancedMesh', async () => {
        const { node, parent } = fixture()
        node.setStateValue('items', [
            { id: 'pod-a', x: 0, color: 0x112233 },
            { id: 'pod-b', x: 2, color: 0x445566 },
        ])
        node.setStateValue('encoding', encoding)

        node.syncWithThree()
        await nextTick()

        expect(parent.group.children).toHaveLength(1)
        const mesh = node.element.mesh as THREE.InstancedMesh
        expect(mesh).toBeInstanceOf(THREE.InstancedMesh)
        expect(mesh.geometry.type).toBe('RoundedBoxGeometry')
        expect(mesh.count).toBe(2)

        const matrix = new THREE.Matrix4()
        mesh.getMatrixAt(1, matrix)
        expect(new THREE.Vector3().setFromMatrixPosition(matrix).x).toBe(2)

        const color = new THREE.Color()
        mesh.getColorAt(1, color)
        expect(color.getHex()).toBe(0x445566)
    })

    it('retains keyed GPU slots across reorder and reuses a removed slot', async () => {
        const { node } = fixture()
        node.setStateValue('items', [
            { id: 'pod-a', x: 0, color: 0xffffff },
            { id: 'pod-b', x: 1, color: 0xffffff },
        ])
        node.setStateValue('encoding', encoding)
        node.syncWithThree()
        await nextTick()

        expect(node.instanceHitAt(0)?.id).toBe('pod-a')
        expect(node.instanceHitAt(1)?.id).toBe('pod-b')

        node.setStateValue('items', [
            { id: 'pod-b', x: 4, color: 0xffffff },
            { id: 'pod-a', x: 5, color: 0xffffff },
        ])
        await nextTick()

        expect(node.instanceHitAt(0)?.id).toBe('pod-a')
        expect(node.instanceHitAt(1)?.id).toBe('pod-b')
        const matrix = new THREE.Matrix4()
        ;(node.element.mesh as THREE.InstancedMesh).getMatrixAt(0, matrix)
        expect(new THREE.Vector3().setFromMatrixPosition(matrix).x).toBe(5)

        node.setStateValue('items', [
            { id: 'pod-b', x: 4, color: 0xffffff },
            { id: 'pod-c', x: 6, color: 0xffffff },
        ])
        await nextTick()

        expect(node.instanceHitAt(0)?.id).toBe('pod-c')
        expect(node.instanceHitAt(1)?.id).toBe('pod-b')
    })

    it('hides holes, restores visibility and disposes replaced buffers on growth', async () => {
        const { node } = fixture()
        const items = ['a', 'b', 'c', 'd', 'e'].map((id, x) => ({ id, x, color: 0xffffff }))
        node.setStateValue('encoding', { ...encoding, visible: item => item.x >= 0 } satisfies InstanceEncoding<Item>)
        node.setStateValue('items', items.slice(0, 3))
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const dispose = vi.spyOn(mesh, 'dispose')
        const matrices = vi.spyOn(mesh, 'setMatrixAt')
        const colors = vi.spyOn(mesh, 'setColorAt')
        node.setStateValue('items', [items[0], { ...items[1], x: -1 }, items[2]])
        await nextTick()
        expect(matrices).toHaveBeenCalledTimes(1)
        expect(mesh.instanceMatrix.array[16]).toBe(0)
        node.setStateValue('items', items.slice(0, 3))
        await nextTick()
        expect(mesh.instanceMatrix.array[16]).toBe(1)
        node.setStateValue('items', [items[0], items[2]])
        await nextTick()
        expect(node.instanceHitAt(1)).toBeUndefined()
        expect(mesh.instanceMatrix.array[16]).toBe(0)
        expect(colors).not.toHaveBeenCalled()
        node.setStateValue('items', items)
        await nextTick()
        expect(dispose).toHaveBeenCalledTimes(1)
        const replacement = node.element.mesh as THREE.InstancedMesh
        expect(replacement.count).toBe(5)
        expect(replacement.instanceMatrix.array[16]).toBe(1)
        const removed = vi.spyOn(replacement, 'dispose')
        node.onRemoved()
        expect(removed).toHaveBeenCalledTimes(1)
    })

    it('reports encoded geometry bounds to parent layouts', () => {
        const { node } = fixture()
        node.setStateValue('items', [
            { id: 'wide', x: 0, color: 0xffffff },
            { id: 'upper', x: 0, color: 0xffffff },
        ])
        node.setStateValue('encoding', {
            transform(_item: Item, index: number) {
                return new THREE.Matrix4().compose(
                    new THREE.Vector3(0, index === 0 ? 0.5 : 2, 0),
                    new THREE.Quaternion(),
                    new THREE.Vector3(index === 0 ? 2 : 1, 1, 3),
                )
            },
            color: () => 0xffffff,
        } satisfies InstanceEncoding<Item>)

        expect(node.measuredSize.value.toArray()).toEqual([2, 2.5, 3])
        node.renderOffset().toArray().forEach(value => expect(value).toBeCloseTo(0))
    })

    it('returns the semantic hit for an instance index', async () => {
        const { node } = fixture()
        const item = { id: 'pod-a', x: 0, color: 0xffffff }
        node.setStateValue('items', [item])
        node.syncWithThree()
        await nextTick()

        expect(node.instanceHitAt(0)).toEqual({
            id: 'pod-a',
            item,
            instanceIndex: 0,
        })
        expect(node.instanceHitAt(1)).toBeUndefined()
    })

    it('writes keyed per-instance bloom masks without changing geometry topology', async () => {
        const { node } = fixture()
        node.setStateValue('items', [
            { id: 'dark', x: 0, color: 0xffffff },
            { id: 'bright', x: 1, color: 0xffffff },
        ])
        node.setStateValue('encoding', {
            ...encoding,
            effects: item => item.id === 'bright' ? { bloom: 'include', bloomGain: 0.4 } : { bloom: 'exclude' },
        } satisfies InstanceEncoding<Item>)
        node.syncWithThree()
        await nextTick()

        const mesh = node.element.mesh as THREE.InstancedMesh
        const mask = mesh.userData.vxInstanceBloomMask as { texture: THREE.DataTexture; size: number; any: boolean }
        expect(mask.any).toBe(true)
        expect(mask.size).toBe(2)
        const values = mask.texture.image.data as Float32Array
        expect(values[0]).toBe(0)
        expect(values[1]).toBeCloseTo(0.4)
        expect(mesh.geometry.getAttribute('vxBloomMask')).toBeUndefined()
        const version = mask.texture.version
        const writes = vi.spyOn(mesh, 'setMatrixAt')
        node.setStateValue('items', [
            { id: 'dark', x: 0, color: 0x112233 },
            { id: 'bright', x: 1, color: 0xffffff },
        ])
        await nextTick()
        expect(mask.texture.version).toBe(version)
        expect(mask.texture.image.data).toBe(values)
        expect(writes).not.toHaveBeenCalled()
        node.setStateValue('items', [{ id: 'dark', x: 0, color: 0x112233 }])
        await nextTick()
        expect(values[1]).toBe(0)
        expect(mesh.userData.vxInstanceBloomMask.any).toBe(false)
        node.onRemoved()
    })

    it('refreshes inherited bloom policy and gain without replacing mesh or mask texture', async () => {
        const { node, parent } = fixture()
        parent.setStateValue('effects', { bloom: 'include', bloomGain: 0.5 })
        node.setStateValue('items', [{ id: 'one', x: 0, color: 0xffffff }])
        node.setStateValue('encoding', { ...encoding, effects: () => ({}) })
        node.syncWithThree()
        await nextTick()
        const mesh = node.element.mesh as THREE.InstancedMesh
        const texture = mesh.userData.vxInstanceBloomMask.texture as THREE.DataTexture
        const value = () => (texture.image.data as Float32Array)[0]
        expect(value()).toBe(0.5)
        parent.setStateValue('effects', { bloom: 'include', bloomGain: 0.25 })
        await nextTick()
        expect(value()).toBe(0.25)
        node.setStateValue('effects', { bloomGain: 0.75 })
        await nextTick()
        expect(value()).toBe(0.75)
        node.setStateValue('effects', undefined)
        await nextTick()
        expect(value()).toBe(0.25)
        parent.setStateValue('effects', { bloom: 'exclude' })
        await nextTick()
        expect(value()).toBe(0)
        expect(mesh.userData.vxInstanceBloomMask.any).toBe(false)
        expect(node.element.mesh).toBe(mesh)
        expect(mesh.userData.vxInstanceBloomMask.texture).toBe(texture)
        node.onRemoved()
    })

    it('resolves semantic instances to world-space bounds', async () => {
        const { node, parent } = fixture()
        node.setStateValue('items', [{ id: 'pod-a', x: 1, color: 0xffffff }])
        node.setStateValue('encoding', encoding)
        node.syncWithThree()
        await nextTick()

        const mesh = node.element.mesh as THREE.InstancedMesh
        mesh.position.set(0, 0, 0)
        parent.group.position.set(4, 1, -2)
        parent.group.scale.setScalar(2)

        const bounds = node.instanceWorldBounds('pod-a')
        expect(bounds?.getCenter(new THREE.Vector3()).toArray()).toEqual([6, 2, -2])
        expect(bounds?.getSize(new THREE.Vector3()).toArray()).toEqual([2, 2, 2])
        expect(node.instanceWorldBounds('missing')).toBeUndefined()
    })

    it('adds the semantic hit to stage pointer events', async () => {
        const { node } = fixture()
        const item = { id: 'pod-a', x: 0, color: 0xffffff }
        node.setStateValue('items', [item])
        node.syncWithThree()
        await nextTick()

        const eventStage = Object.create(VuetrexStage.prototype) as VuetrexStage
        ;(eventStage as any).selectedObject = node.element.mesh
        ;(eventStage as any).selectedInstanceId = 0

        let received: VxMouseEvent | undefined
        node.onClick = event => { received = event as VxMouseEvent }
        eventStage.onCanvasClick(new MouseEvent('mousedown'))

        expect(received?.vxInstance).toEqual({
            id: 'pod-a',
            item,
            instanceIndex: 0,
        })
    })
})
