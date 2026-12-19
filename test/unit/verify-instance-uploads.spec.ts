import * as THREE from 'three'
import { WebGLAttributes } from 'three/src/renderers/webgl/WebGLAttributes.js'
import { expect, it, vi } from 'vitest'
import { InstanceBufferWriter } from '@/lib-components/three/InstanceBufferWriter.js'

it('submits only 360 colour bytes for 30 sparse edits across 50,000 slots', () => {
    const bufferSubData = vi.fn()
    const attributes = new WebGLAttributes({
        createBuffer: vi.fn(), bindBuffer: vi.fn(), bufferData: vi.fn(), bufferSubData,
    } as unknown as WebGL2RenderingContext)
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial(), 50000)
    const writer = new InstanceBufferWriter(mesh)
    const matrix = new THREE.Matrix4()
    const white = new THREE.Color(), red = new THREE.Color('red')
    function draw(n: number) {
        for (let i = 0; i < 50000; i++) {
            writer.write(i, String(i), matrix, i % 1000 === 0 && i < n * 1000 ? red : white, true)
        }
        writer.commit(50000, [])
        attributes.update(mesh.instanceMatrix, 34962)
        attributes.update(mesh.instanceColor!, 34962)
    }
    draw(0)
    draw(30)
    expect(bufferSubData).toHaveBeenCalledTimes(30)
    for (const [i, call] of bufferSubData.mock.calls.entries()) {
        expect(call[1]).toBe(i * 12000)
        expect(call[2]).toBe(mesh.instanceColor!.array)
        expect(call[4]).toBe(3)
    }
    draw(30)
    expect(bufferSubData).toHaveBeenCalledTimes(30)
    mesh.dispose()
    mesh.geometry.dispose()
    mesh.material.dispose()
})
