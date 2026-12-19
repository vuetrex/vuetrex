import { channelValue, blockSize, ChannelQueue } from '../ChannelQueue.js'
import {
    mappedColor, mappedRecord, mappedTransform, mappedVisibility, mappingContext,
} from './compiler/evaluator.js'
import type { GeometryParameterValues, GeometryRecord, GeometrySet, GeometrySource, ParameterMapOptions } from './types.js'

/**
 * A terminal parameter map preserves record identity and batch membership.
 * Only the host's index is mutable. Compiler inputs and published records stay immutable.
 */
export class MappedGeometry {
    private readonly channels = new ChannelQueue()
    private readonly records: GeometryRecord[] = []
    private readonly changed = new Map<number, GeometryRecord>()

    constructor(source: GeometrySource, input: GeometrySet, parameters: GeometryParameterValues) {
        const options = source.parameters as ParameterMapOptions
        for (let start = 0; start < input.records.length; start += blockSize) {
            const offset = start
            const rows = input.records.slice(offset, offset + blockSize)
            const contexts = rows.map((row, i) => mappingContext(row, source.key ?? 'root', offset + i))
            const transforms = channelValue(() => rows.map((row, i) => mappedTransform(row, contexts[i], options, parameters)))
            const colors = channelValue(() => rows.map((row, i) => mappedColor(row, contexts[i], options, parameters)))
            const visibility = channelValue(() => rows.map((row, i) => mappedVisibility(row, contexts[i], options, parameters)))
            this.channels.add(() => {
                const matrices = transforms.value
                const rgb = colors.value
                const visible = visibility.value
                for (let i = 0; i < rows.length; i++) {
                    const index = offset + i
                    const prior = this.records[index]
                    if (prior && prior.visible === visible[i] && prior.color.equals(rgb[i])
                        && (prior.matrix === matrices[i].matrix || prior.matrix.equals(matrices[i].matrix))) continue
                    this.changed.set(index, mappedRecord(rows[i], contexts[i], matrices[i], rgb[i], visible[i]))
                }
            })
        }
    }

    flush() {
        this.changed.clear()
        this.channels.flush()
        let spatial = false
        for (const [index, next] of this.changed) {
            const prior = this.records[index]
            spatial ||= !prior || prior.visible !== next.visible || !prior.matrix.equals(next.matrix)
            this.records[index] = next
        }
        // Publish a new shallow-ref identity without copying every unchanged record.
        return { set: { records: this.records }, changed: this.changed, spatial }
    }

    dispose(): void {
        this.channels.clear()
    }
}
