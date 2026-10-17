import * as THREE from 'three'
import { describe, expect, it, vi } from 'vitest'
import { particles, particleGraphSignature } from '@/lib-components/particles/index.js'
import { compileParticles } from '@/lib-components/particles/compiler/evaluator.js'
import { CpuParticleBackend } from '@/lib-components/particles/compiler/cpuBackend.js'
import { gpuParticlePosition } from '@/lib-components/particles/compiler/gpuPathMotion.js'
import { ComposerController } from '@/lib-components/three/postprocessing/ComposerController.js'
import { particleLife } from '@/lib-components/particles/compiler/lifetime.js'
import { createParticleBackend, registerParticleBackend } from '@/lib-components/particles/backend.js'
import type { ParticleSource } from '@/lib-components/particles/types.js'

const context = {
    parameters: {}, pixelRatio: 1,
    resolveTarget: () => ({ center: new THREE.Vector3(), radius: new THREE.Vector3(1, 1, 1) }),
}
const backendFor = (source: ParticleSource, gpu = false) => new CpuParticleBackend(compileParticles(source), context, gpu)
const pointsOf = (backend: CpuParticleBackend) => backend.object.children[0] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
const line = [[0, 0, 0], [0, 4, 0], [3, 4, 0]] as const

describe('optional particle lifetimes', () => {
    it('keeps functional/fluent graphs equivalent and immutable with independent glow', () => {
        const path = particles.path(line, { count: 4, interpolation: 'linear' })
        const motion = { lifetime: 2, speed: -1, travel: 'segment' as const }
        const style = { shape: 'glow' as const }
        const fluent = path.motion(motion).appearance(style)
        const functional = particles.appearance(particles.motion(path, motion), style)
        expect(particleGraphSignature(fluent)).toBe(particleGraphSignature(functional))
        expect(Object.isFrozen(fluent.parameters)).toBe(true)
        expect(path.kind).toBe('path')
        motion.lifetime = 9
        expect(compileParticles(fluent).emitters[0].motion.lifetime).toBe(2)
        const glow = backendFor(path.appearance(style))
        expect(pointsOf(glow).material.defines.PARTICLE_SHAPE_GLOW).toBe(1)
        expect(pointsOf(glow).geometry.getAttribute('particleLife').getY(0)).toBe(1)
        glow.dispose()
    })

    it.each([0, -1, Infinity, NaN, undefined])('rejects invalid resolved lifetime %s', lifetime => {
        const source = particles.path(line).motion({ lifetime: () => lifetime as number })
        expect(() => backendFor(source)).toThrow('positive finite')
    })

    it('rejects segment clouds, missing lifetimes, smoothing, and invalid travel before dispatch', () => {
        for (const source of [
            particles.cloud([0, 0, 0]).motion({ lifetime: 1, travel: 'segment' }),
            particles.path(line, { interpolation: 'linear' }).motion({ travel: 'segment' }),
            particles.path(line).motion({ lifetime: 1, travel: 'segment' }),
        ]) expect(() => createParticleBackend(compileParticles(source), context)).toThrow('linear path')
        expect(() => backendFor(particles.path(line).motion({ travel: 'bogus' as 'path' }))).toThrow('travel')
        expect(() => backendFor(particles.path(line).motion({ lifetime: particles.param('life', 0) }))).toThrow('positive finite')
    })

    it.each([0, 1])('rejects compiled segment paths with %s points before backend dispatch', count => {
        const program = compileParticles(particles.path(line, { interpolation: 'linear' })
            .motion({ lifetime: 1, travel: 'segment' }).simulate({ backend: 'segment-validation-test' }))
        const emitter = program.emitters[0]
        if (emitter.kind !== 'path') throw new Error('Expected a path emitter.')
        const invalid = {
            emitters: [{ ...emitter, path: { ...emitter.path, points: line.slice(0, count) } }],
        }
        const factory = vi.fn(() => { throw new Error('Backend must not be created.') })
        const unregister = registerParticleBackend('segment-validation-test', factory)
        try {
            expect(() => createParticleBackend(invalid, context)).toThrow('at least two path points')
            expect(factory).not.toHaveBeenCalled()
        } finally {
            unregister()
        }
    })

    it('stagger births deterministically in steady state and renew from stable birth phases', () => {
        const source = particles.path(line, { count: 4, interpolation: 'linear', seed: 'fixed' }).motion({ lifetime: 2, speed: 1 })
        const backend = backendFor(source)
        const points = pointsOf(backend)
        const birth = [...points.geometry.getAttribute('position').array]
        const life = points.geometry.getAttribute('particleLife')
        expect(Array.from({ length: 4 }, (_, i) => life.getX(i))).toEqual([1, 0.75, 0.5, 0.25])
        backend.update(2, 2)
        expect([...points.geometry.getAttribute('position').array]).toEqual(birth)
        backend.update(1.9, 0)
        expect(life.getX(0)).toBeCloseTo(0.05)
        expect(life.getY(0)).toBeCloseTo(particleLife(1.9, 2, 0).opacity)
        backend.dispose()
        const random = particles.path(line, { count: 4, seed: 'fixed', distribution: 'random' }).motion({ lifetime: ({ index }) => index + 1 })
        const a = backendFor(random), b = backendFor(random)
        expect(pointsOf(a).geometry.getAttribute('particleLife').array).toEqual(pointsOf(b).geometry.getAttribute('particleLife').array)
        a.dispose(); b.dispose()
    })

    it.each([1, -1])('samples CPU and GPU full-route age and signed speed %s identically', speed => {
        const source = particles.path(line, { count: 4, interpolation: 'linear', spread: 0.1 }).motion({ lifetime: 2, speed })
        const cpu = backendFor(source), gpu = backendFor(source, true)
        const cp = pointsOf(cpu), gp = pointsOf(gpu)
        const position = gp.geometry.getAttribute('position')
        if (!(position instanceof THREE.BufferAttribute)) throw new Error('Expected a non-interleaved position buffer.')
        const version = position.version
        for (const time of [0, 0.5, 1.999, 2, 6.5]) {
            cpu.update(time, 0.5); gpu.update(time, 0.5)
            for (let index = 0; index < 4; index++) {
                const sampled = gpuParticlePosition(gp, index)!
                expect(sampled.distanceTo(new THREE.Vector3().fromBufferAttribute(cp.geometry.getAttribute('position'), index))).toBeLessThan(1e-6)
            }
        }
        expect(gp.material.uniforms.pathMotionTime.value).toBe(6.5)
        expect(position.version).toBe(version)
        cpu.dispose(); gpu.dispose()
    })

    it.each([false, true])('hides vertical segment endpoints and excludes picks (GPU: %s)', gpu => {
        const source = particles.path(line, { count: 1, interpolation: 'linear' }).motion({ lifetime: 8, speed: 1, travel: 'segment' })
        const backend = backendFor(source, gpu), points = pointsOf(backend)
        backend.update(3, 3)
        const sampled = gpu ? gpuParticlePosition(points, 0)! : new THREE.Vector3().fromBufferAttribute(points.geometry.getAttribute('position'), 0)
        expect(sampled.toArray()).toEqual([0, 3, 0])
        backend.update(4, 1)
        expect(backend.particleHitAt(0, points)).toBeUndefined()
        const ray = new THREE.Raycaster(new THREE.Vector3(0, 4, 3), new THREE.Vector3(0, 0, -1))
        points.updateMatrixWorld(true)
        expect(ray.intersectObject(points)).toEqual([])
        backend.update(8, 4)
        expect(backend.particleHitAt(0, points)).toBeDefined()
        backend.dispose()
    })

    it.each([false, true])('handles reverse births at corners and segment spread (GPU: %s)', gpu => {
        const source = particles.path([[0, 0, 0], [0, 2, 0], [2, 2, 0]], { count: 2, interpolation: 'linear', spread: 0.02 })
            .motion({ speed: -1, lifetime: 4, travel: 'segment' })
        const backend = backendFor(source, gpu), points = pointsOf(backend)
        // Slot 1 has birth phase 0.5 and age 2 at time zero: upstream endpoint is hidden.
        expect(backend.particleHitAt(1, points)).toBeUndefined()
        backend.update(2.5, 2.5)
        const p = gpu ? gpuParticlePosition(points, 1)! : new THREE.Vector3().fromBufferAttribute(points.geometry.getAttribute('position'), 1)
        expect(p.y).toBeCloseTo(1.5)
        expect(Math.hypot(p.x, p.z)).toBeCloseTo(0.02)
        backend.dispose()
    })

    it('resets cloud force integration at births, including large jumps and initial stagger', () => {
        const source = particles.cloud([0, 0, 0], { count: 1, radius: 0 })
            .motion({ lifetime: 1, velocity: [1, 0, 0] })
            .simulate({ maxDelta: 0.01, forces: [{ type: 'gravity', acceleration: [0, -1, 0] }] })
        const backend = backendFor(source), points = pointsOf(backend)
        const initial = [...points.geometry.getAttribute('position').array]
        backend.update(1, 1)
        expect([...points.geometry.getAttribute('position').array]).toEqual(initial)
        backend.update(100, 99)
        expect([...points.geometry.getAttribute('position').array]).toEqual(initial)
        backend.dispose()
    })

    it.each([false, true])('keeps buffers, material, and route stable during numeric updates (GPU: %s)', gpu => {
        const source = (speed: number, lifetime: number) => particles.path(line, { count: 4, interpolation: 'linear' }).motion({ speed, lifetime, travel: 'segment' })
        const backend = backendFor(source(1, 3), gpu), points = pointsOf(backend)
        const geometry = points.geometry, material = points.material
        const position = geometry.getAttribute('position'), motion = geometry.getAttribute('pathMotion')
        const texture = material.uniforms.pathMotionTexture?.value
        const disposeGeometry = vi.spyOn(geometry, 'dispose')
        expect(backend.reconcile(compileParticles(source(-1, 4)), context)).toBe(true)
        expect(points.geometry).toBe(geometry)
        expect(points.material).toBe(material)
        expect(geometry.getAttribute('position')).toBe(position)
        expect(geometry.getAttribute('pathMotion')).toBe(motion)
        expect(material.uniforms.pathMotionTexture?.value).toBe(texture)
        expect(disposeGeometry).not.toHaveBeenCalled()
        expect(backend.reconcile(compileParticles(source(1, 3).appearance({ shape: 'glow' })), context)).toBe(false)
        backend.dispose(); backend.dispose()
        expect(disposeGeometry).toHaveBeenCalledOnce()
    })

    it('drains current lives without future births and reports the bounded final death', () => {
        const backend = backendFor(particles.path(line, { count: 4, interpolation: 'linear' }).motion({ lifetime: 2 }), true)
        const points = pointsOf(backend)
        backend.update(0.25, 0.25)
        expect(backend.retire(0.25)).toBe(2)
        backend.update(1.51, 1.26)
        expect(backend.particleHitAt(1, points)).toBeUndefined()
        expect(backend.particleHitAt(0, points)).toBeDefined()
        backend.update(2, 0.49)
        expect(gpuParticlePosition(points, 0)).toBeUndefined()
        backend.dispose()
    })
})


describe('particle glow selected bloom', () => {
    it('preserves shader coverage, lifecycle opacity, fog uniforms, and the GPU clock', () => {
        const backend = backendFor(particles.path(line, { interpolation: 'linear', count: 2 })
            .motion({ lifetime: 2 }).appearance({ shape: 'glow', opacity: 0.4 }), true)
        const points = pointsOf(backend)
        const renderer = { toneMapping: THREE.NoToneMapping, toneMappingExposure: 1, outputColorSpace: THREE.SRGBColorSpace,
            getPixelRatio: () => 1, getSize: (target: THREE.Vector2) => target.set(100, 100), setSize: vi.fn(), setPixelRatio: vi.fn(),
        } as unknown as THREE.WebGLRenderer
        const composer = new ComposerController(renderer, new THREE.Scene(), new THREE.PerspectiveCamera(), 100, 100)
        const mask = (composer as any).emissionMaterial(points.material, 0.1, 0.8, points) as THREE.ShaderMaterial
        expect(mask.defines).toMatchObject({ GPU_PATH_MOTION: 1, PARTICLE_SHAPE_GLOW: 1, VX_PARTICLE_BLOOM: 1 })
        expect(mask.vertexShader).toBe(points.material.vertexShader)
        expect(mask.uniforms.pathMotionTime).toBe(points.material.uniforms.pathMotionTime)
        expect(mask.uniforms.fogColor).toBeDefined()
        expect(mask.fragmentShader).toContain('vOpacity * coverage')
        expect(mask.fragmentShader).toContain('core * 0.8 + halo * 0.34')
        backend.update(1.99, 1.99)
        expect(mask.uniforms.pathMotionTime.value).toBe(1.99)
        composer.destroy(); backend.dispose()
    })
})


describe('particle numeric update validation', () => {
    it('uses captured topology when a parameter object is mutated in place', () => {
        const parameters = { count: 2, life: 2, shape: 'glow' }
        const configured = { ...context, parameters }
        const source = particles.path(line, { count: particles.param('count', 2), interpolation: 'linear' })
            .motion({ lifetime: particles.param('life', 2) })
            .appearance({ shape: particles.param<'glow' | 'disc'>('shape', 'glow') })
        const backend = new CpuParticleBackend(compileParticles(source), configured, true)
        const points = pointsOf(backend)
        parameters.life = 4
        expect(backend.reconcile(compileParticles(source), configured)).toBe(true)
        expect(points.geometry.getAttribute('particleLifetime').getX(0)).toBe(4)
        parameters.count = 3
        expect(backend.reconcile(compileParticles(source), configured)).toBe(false)
        parameters.count = 2; parameters.shape = 'disc'
        expect(backend.reconcile(compileParticles(source), configured)).toBe(false)
        backend.dispose()
    })

    it('preserves live slots when a lifetime field fails validation during an update', () => {
        const source = (lifetime: number | ((context: { index: number }) => number)) =>
            particles.path(line, { count: 2, interpolation: 'linear' }).motion({ lifetime })
        const backend = backendFor(source(2), true), points = pointsOf(backend)
        backend.update(0.25, 0.25)
        const positions = [gpuParticlePosition(points, 0)!.toArray(), gpuParticlePosition(points, 1)!.toArray()]
        expect(() => backend.reconcile(compileParticles(source(({ index }) => index ? 0 : 3)), context)).toThrow('positive finite')
        expect([gpuParticlePosition(points, 0)!.toArray(), gpuParticlePosition(points, 1)!.toArray()]).toEqual(positions)
        expect(points.geometry.getAttribute('particleLifetime').getX(0)).toBe(2)
        backend.dispose()
    })
})
