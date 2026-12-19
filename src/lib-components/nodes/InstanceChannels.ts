import { isReactive } from 'vue'
import { channelValue, blockSize } from '../ChannelQueue.js'
import * as THREE from 'three'
import type { InstanceEncoding } from './InstanceNode.js'

/** Shared by pre-mount layout and realization. No slot mutations during layout. */
export function instanceBlocks<T>(items: readonly T[], encoding?: InstanceEncoding<T>) {
    const blocks = []
    for (let start = 0; start < items.length; start += blockSize) {
        const offset = start
        const rows = items.slice(start, start + blockSize)
        const matrices = channelValue(() => rows.map((item, i) => {
            const matrix = encoding?.transform(item, offset + i)
                ?? new THREE.Matrix4().makeTranslation(0, offset + i + 0.5, 0)
            // Read reactive elements while tracking, before the deferred buffer commit.
            return isReactive(matrix) || isReactive(matrix.elements) ? matrix.clone() : matrix
        }))
        const visible = channelValue(() => rows.map((item, i) => encoding?.visible?.(item, offset + i) ?? true))
        blocks.push({ offset, rows, matrices, visible })
    }
    return blocks
}
