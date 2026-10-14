import { resolveParticleValue } from '../parameters.js'
import type { CompiledParticleProgram } from './types.js'

export function validateParticleProgram(program: CompiledParticleProgram, parameters: Readonly<Record<string, unknown>>) {
    for (const emitter of program.emitters) {
        const travel = resolveParticleValue(emitter.motion.travel, parameters) ?? 'path'
        if (travel !== 'path' && travel !== 'segment') throw new TypeError('Particle travel must be path or segment.')
        if (travel === 'segment' && (emitter.kind !== 'path' || emitter.options.interpolation !== 'linear' || emitter.motion.lifetime === undefined)) {
            throw new TypeError('Segment travel requires a linear path and a lifetime.')
        }
        if (travel === 'segment' && emitter.kind === 'path' && emitter.path.points.length < 2) {
            throw new TypeError('Segment travel requires at least two path points.')
        }
        const lifetime = emitter.motion.lifetime
        if (lifetime !== undefined && typeof lifetime !== 'function') {
            validateLifetime(resolveParticleValue(lifetime, parameters))
        }
    }
}

export function validateLifetime(value: unknown): asserts value is number {
    if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) {
        throw new TypeError('Particle lifetime must be positive finite seconds.')
    }
}
