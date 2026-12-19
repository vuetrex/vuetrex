import * as THREE from 'three'

const hidden = new THREE.Matrix4().makeScale(0, 0, 0)

function matches(array: ArrayLike<number>, offset: number, matrix: THREE.Matrix4): boolean {
    for (let i = 0; i < 16; i++) {
        if (array[offset + i] !== Math.fround(matrix.elements[i])) return false
    }
    return true
}

// Three merges overlapping ranges at upload. Keep pending ranges across Vue
// flushes, including an explicit full range when fragmentation gets expensive.
function upload(attribute: THREE.BufferAttribute, slots: number[]): void {
    if (!slots.length) return
    const stride = attribute.itemSize
    if (slots.length < attribute.count / 2) {
        slots.sort((a, b) => a - b)
        for (let i = 0; i < slots.length;) {
            const start = slots[i++]
            while (i < slots.length && slots[i] === slots[i - 1] + 1) i++
            attribute.addUpdateRange(start * stride, (slots[i - 1] - start + 1) * stride)
            if (attribute.updateRanges.length > 128) break
        }
    }
    if (slots.length >= attribute.count / 2 || attribute.updateRanges.length > 128) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, attribute.array.length)
    }
    attribute.needsUpdate = true
    slots.length = 0
}

/** One writer per mesh. Hosts retain key allocation and picking metadata. */
export class InstanceBufferWriter {
    private readonly matrices: number[] = []
    private readonly colors: number[] = []
    private readonly keys: (string | undefined)[] = []
    private readonly visible: Uint8Array
    private initial = true
    private spatial = true

    constructor(private readonly mesh: THREE.InstancedMesh) {
        this.visible = new Uint8Array(mesh.instanceMatrix.count)
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        // Allocate before the first render, even for an initially empty batch.
        mesh.instanceColor = new THREE.InstancedBufferAttribute(
            new Float32Array(mesh.instanceMatrix.count * 3).fill(1), 3,
        ).setUsage(THREE.DynamicDrawUsage)
    }

    write(slot: number, key: string, matrix: THREE.Matrix4, color: THREE.Color, visible: boolean): void {
        this.writeTransform(slot, key, matrix, visible)
        this.writeColor(slot, color)
    }

    writeTransform(slot: number, key: string, matrix: THREE.Matrix4, visible: boolean): void {
        if (this.keys[slot] !== key || this.visible[slot] !== +visible) this.spatial = true
        this.keys[slot] = key
        this.visible[slot] = +visible
        this.writeMatrix(slot, visible ? matrix : hidden)
    }

    writeColor(slot: number, color: THREE.Color): void {
        const array = this.mesh.instanceColor!.array
        const index = slot * 3
        if (array[index] !== Math.fround(color.r) || array[index + 1] !== Math.fround(color.g)
            || array[index + 2] !== Math.fround(color.b)) {
            this.mesh.setColorAt(slot, color)
            if (!this.initial) this.colors.push(slot)
        }
    }

    private writeMatrix(slot: number, matrix: THREE.Matrix4): void {
        if (matches(this.mesh.instanceMatrix.array, slot * 16, matrix)) return
        this.mesh.setMatrixAt(slot, matrix)
        this.spatial = true
        if (!this.initial) this.matrices.push(slot)
    }

    commit(count: number, freeSlots: readonly number[]): boolean {
        for (const slot of freeSlots) {
            if (this.keys[slot] === undefined && (!this.initial || slot >= count)) continue
            this.keys[slot] = undefined
            this.visible[slot] = 0
            this.spatial = true
            this.writeMatrix(slot, hidden)
        }
        this.mesh.count = count
        // Initial GPU buffer creation already copies the entire typed array.
        this.initial = false
        upload(this.mesh.instanceMatrix, this.matrices)
        upload(this.mesh.instanceColor!, this.colors)
        if (!this.spatial) return false
        this.mesh.computeBoundingBox()
        this.mesh.computeBoundingSphere()
        this.spatial = false
        return true
    }
}
