import * as THREE from 'three'
import { createParticleNode, particleGraphSignature } from '../graph.js'
import { particleLife } from './lifetime.js'
import { validateLifetime, validateParticleProgram } from './validation.js'
import vertexShader from '../glsl/particles-vertex.glsl?raw'
import fragmentShader from '../glsl/particles-fragment.glsl?raw'
import { attachGpuPathMotion, supportsGpuPathMotion } from './gpuPathMotion.js'
import { resolveParticleField } from '@/lib-components/particles/fields.js'
import { resolveParticleValue } from '@/lib-components/particles/parameters.js'
import { LinearParticlePath, type ParticleMotionPath } from '@/lib-components/particles/compiler/path.js'
import type { ParticleBackend } from '@/lib-components/particles/backend.js'
import type {
    CompiledCloudEmitter,
    CompiledParticleEmitter,
    CompiledParticleProgram,
    CompiledPathEmitter,
    ParticleBackendContext,
    ResolvedParticleTarget,
} from '@/lib-components/particles/compiler/types.js'
import type {
    ParticleAppearanceOptions,
    ParticleColor,
    ParticleContext,
    ParticleForce,
    ParticleHit,
    ParticleTarget,
    ParticleVector3Like,
} from '@/lib-components/particles/types.js'

interface RuntimeForce {
    readonly type: 'gravity' | 'attractor' | 'vortex'
    readonly vector?: THREE.Vector3
    readonly target?: ParticleTarget
    readonly strength?: number
    readonly radius: number
}

interface RuntimeParticle {
    readonly hit: ParticleHit
    readonly context: ParticleContext<any>
    readonly emitter: CompiledParticleEmitter
    readonly lifetime?: number
    readonly segment?: ReturnType<LinearParticlePath['birthSegment']>
    readonly phase: number
    readonly path?: ParticleMotionPath
    readonly pathLength: number
    readonly cloudOffset?: THREE.Vector3
    readonly velocity: THREE.Vector3
    readonly simulationVelocity: THREE.Vector3
    readonly simulationOffset: THREE.Vector3
    readonly turbulence: number
    readonly turbulenceScale: number
    readonly speed: number
    readonly spread: number
    readonly forces: readonly RuntimeForce[]
    readonly drag: number
    readonly maxDelta: number
    simulationTime?: number
    readonly simulationActive: boolean
    readonly batch: RuntimeBatch
    readonly batchIndex: number
}

interface RuntimeBatch {
    readonly key: string
    readonly points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
    readonly positions: Float32Array
    readonly hits: ParticleHit[]
    readonly particles: RuntimeParticle[]
    count: number
    gpuMotion?: ReturnType<typeof attachGpuPathMotion>
}

interface ResolvedStyle {
    readonly shape: 'soft-disc' | 'disc' | 'square' | 'glow'
    readonly blending: 'normal' | 'additive'
    readonly depthWrite: boolean
    readonly sizeAttenuation: boolean
}

const defaultTarget: ResolvedParticleTarget = {
    center: new THREE.Vector3(),
    radius: new THREE.Vector3(1, 1, 1),
}

export class CpuParticleBackend implements ParticleBackend {
    readonly object = new THREE.Group()
    readonly particleCount: number

    private readonly particles: RuntimeParticle[] = []
    private readonly cpuParticles: RuntimeParticle[] = []
    private readonly batches: RuntimeBatch[] = []
    private readonly batchByObject = new WeakMap<THREE.Object3D, RuntimeBatch>()
    private readonly bounds = new THREE.Box3()
    private lastTime?: number
    private retiredAt?: number
    private realizationSignature: string

    constructor(
        private program: CompiledParticleProgram,
        private backendContext: ParticleBackendContext,
        private readonly gpuPaths = false,
    ) {
        validateParticleProgram(program, backendContext.parameters)
        this.realizationSignature = numericUpdateSignature(program, backendContext)
        this.object.name = gpuPaths ? 'vx-particle-backend-auto' : 'vx-particle-backend-cpu'
        try { this.build() }
        catch (error) { this.dispose(); throw error }
        this.particleCount = this.particles.length
        this.update(0, 0)
    }

    update(timeSeconds: number, deltaSeconds: number): void {
        const delta = this.lastTime === undefined ? 0 : Math.max(0, deltaSeconds)
        this.lastTime = timeSeconds
        for (const particle of this.cpuParticles) this.updateParticle(particle, timeSeconds, delta)
        for (const batch of this.batches) {
            if (batch.gpuMotion) {
                batch.gpuMotion.update(timeSeconds)
                continue
            }
            batch.points.geometry.attributes.particleLife.needsUpdate = true
            batch.points.geometry.attributes.position.needsUpdate = true
            batch.points.geometry.computeBoundingSphere()
        }
    }

    localBounds(target = new THREE.Box3()): THREE.Box3 {
        target.makeEmpty()
        if (this.retiredAt !== undefined) return target
        const point = new THREE.Vector3()
        for (const batch of this.batches) {
            if (batch.gpuMotion) {
                if (batch.count > 0) target.union(batch.points.geometry.boundingBox!)
                continue
            }
            for (let index = 0; index < batch.count; index++) {
                if (!this.visible(batch.particles[index], this.lastTime ?? 0)) continue
                point.fromArray(batch.positions, index * 3)
                target.expandByPoint(point)
            }
        }
        return target
    }

    particleHitAt(index: number, object?: THREE.Object3D): ParticleHit | undefined {
        const batch = object ? this.batchByObject.get(object) : this.batches[0]
        if (!batch) return undefined
        const particle = batch.particles[index]
        return particle && this.visible(particle, this.lastTime ?? 0) ? batch.hits[index] : undefined
    }

    reconcile(program: CompiledParticleProgram, context: ParticleBackendContext): boolean {
        const signature = numericUpdateSignature(program, context)
        if (this.retiredAt !== undefined || this.realizationSignature !== signature) return false
        validateParticleProgram(program, context.parameters)
        const counts = program.emitters.map(emitter => resolveCount(emitter, context))
        const allocatedCounts = this.program.emitters.map(() => 0)
        for (const particle of this.particles) allocatedCounts[particle.emitter.emitterIndex]++
        if (counts.some((count, index) => count !== allocatedCounts[index])) return false
        // Validate and resolve new slots before mutating the live realization.
        const plans = this.batches.map(batch => ({ batch, particles: batch.particles.map(previous => {
            const emitter = program.emitters[previous.emitter.emitterIndex]
            const particle = this.createParticle(emitter, previous.context.index, counts[emitter.emitterIndex], batch,
                previous.path, previous.batchIndex, context)
            if (particle.lifetime === previous.lifetime) {
                particle.simulationOffset.copy(previous.simulationOffset)
                particle.simulationVelocity.copy(previous.simulationVelocity)
                particle.simulationTime = previous.simulationTime
            }
            return particle
        }) }))
        this.program = program
        this.backendContext = context
        this.realizationSignature = signature
        this.particles.length = 0
        this.cpuParticles.length = 0
        for (const { batch, particles } of plans) {
            particles.forEach((particle, index) => {
                batch.particles[index] = particle
                batch.hits[index] = particle.hit
                writeAppearance(batch, index, particle.emitter.appearance, particle.context, context)
                this.particles.push(particle)
                if (!batch.gpuMotion) this.cpuParticles.push(particle)
            })
            for (const attribute of ['color', 'particleSize', 'particleOpacity']) batch.points.geometry.attributes[attribute].needsUpdate = true
            batch.gpuMotion?.refresh(batch.particles.map(particle => ({
                phase: particle.phase, speed: particle.speed, spread: particle.spread,
                angle: particle.context.random * Math.PI * 2,
                lifetime: particle.lifetime, segment: particle.segment,
            })))
        }
        this.update(this.lastTime ?? 0, 0)
        return true
    }

    retire(time: number): number | undefined {
        if (!this.particles.some(particle => particle.lifetime !== undefined)) return undefined
        this.retiredAt = time
        let death = time
        for (const particle of this.particles) {
            if (particle.lifetime !== undefined) {
                const life = particleLife(time, particle.lifetime, particle.phase * particle.lifetime)
                death = Math.max(death, time + particle.lifetime - life.age)
            }
        }
        for (const batch of this.batches) batch.gpuMotion?.retire(time)
        this.update(time, 0)
        return death
    }

    private life(particle: RuntimeParticle, time: number) {
        return particleLife(time, particle.lifetime, particle.phase * (particle.lifetime ?? 0), this.retiredAt)
    }

    private visible(particle: RuntimeParticle, time: number): boolean {
        if (this.retiredAt !== undefined && particle.lifetime === undefined) return false
        const life = this.life(particle, time)
        return life.visible && (!particle.segment || Math.abs(particle.speed) * life.age < particle.segment.remaining)
    }

    dispose(): void {
        for (const batch of this.batches) {
            batch.points.removeFromParent()
            batch.gpuMotion?.dispose()
            batch.points.geometry.dispose()
            batch.points.material.dispose()
        }
        this.object.clear()
        this.particles.length = 0
        this.cpuParticles.length = 0
        this.batches.length = 0
        this.lastTime = undefined
    }

    private build(): void {
        const emitters = this.program.emitters
        const batchPlans = new Map<string, { style: ResolvedStyle, emitters: CompiledParticleEmitter[], count: number }>()
        for (const emitter of emitters) {
            const count = resolveCount(emitter, this.backendContext)
            const style = resolveStyle(emitter.appearance, this.backendContext)
            const gpu = this.gpuPaths && supportsGpuPathMotion(emitter)
            const key = `${style.shape}|${style.blending}|${style.depthWrite}|${style.sizeAttenuation}${gpu ? `|gpu:${emitter.emitterIndex}` : ''}`
            const plan = batchPlans.get(key) ?? { style, emitters: [], count: 0 }
            plan.emitters.push(emitter)
            plan.count += count
            batchPlans.set(key, plan)
        }

        for (const [key, plan] of batchPlans) {
            const batch = createBatch(key, plan.style, plan.count, this.backendContext.pixelRatio)
            this.batches.push(batch)
            this.batchByObject.set(batch.points, batch)
            this.object.add(batch.points)

            const batchParticles = batch.particles
            for (const emitter of plan.emitters) {
                const count = resolveCount(emitter, this.backendContext)
                // One immutable sampling path per emitter, shared by all its particles.
                const path = emitter.kind === 'path' ? createMotionPath(emitter) : undefined
                for (let localIndex = 0; localIndex < count; localIndex++) {
                    const particle = this.createParticle(emitter, localIndex, count, batch, path)
                    batch.hits[particle.batchIndex] = particle.hit
                    writeAppearance(batch, particle.batchIndex, emitter.appearance, particle.context, this.backendContext)
                    batch.count++
                    this.particles.push(particle)
                    batchParticles.push(particle)
                }
            }
            batch.points.geometry.setAttribute('particleLife', new THREE.BufferAttribute(new Float32Array(batch.count * 3).fill(1), 3))
            const originalRaycast = batch.points.raycast
            batch.points.raycast = (raycaster, intersections) => {
                const hits: THREE.Intersection[] = []
                originalRaycast.call(batch.points, raycaster, hits)
                intersections.push(...hits.filter(hit => hit.index !== undefined && this.particleHitAt(hit.index, batch.points)))
            }
            const geometry = batch.points.geometry
            geometry.setAttribute('position', new THREE.BufferAttribute(batch.positions, 3))
            const emitter = plan.emitters[0]
            if (this.gpuPaths && supportsGpuPathMotion(emitter)) {
                for (const particle of batchParticles) this.updateParticle(particle, 0, 0)
                batch.gpuMotion = attachGpuPathMotion(batch.points, emitter, batchParticles.map(particle => ({
                    phase: particle.phase, speed: particle.speed, spread: particle.spread,
                    angle: particle.context.random * Math.PI * 2,
                    lifetime: particle.lifetime, segment: particle.segment,
                })), (index, time) => this.pathPosition(batchParticles[index], time),
                    (index, time) => this.visible(batchParticles[index], time))
            } else {
                for (const particle of batchParticles) this.cpuParticles.push(particle)
            }
        }
    }

    private createParticle(
        emitter: CompiledParticleEmitter,
        localIndex: number,
        count: number,
        batch: RuntimeBatch,
        path?: ParticleMotionPath,
        batchIndex = batch.count,
        backendContext = this.backendContext,
    ): RuntimeParticle {
        const seed = resolveParticleValue(emitter.options.seed, backendContext.parameters) ?? emitter.key
        const random = randomAt(seed, localIndex, emitter.emitterIndex)
        const distribution = emitter.options.distribution
        const phase = distribution === 'random' || emitter.kind === 'cloud'
            ? random
            : count <= 1 ? 0 : localIndex / count
        const item = emitter.kind === 'path' ? emitter.path.item : emitter.cloud.item
        const context: ParticleContext<any> = Object.freeze({
            key: `${emitter.key}:${localIndex}`,
            index: localIndex,
            emitterIndex: emitter.emitterIndex,
            item,
            random,
            phase,
        })
        const hit: ParticleHit = Object.freeze({
            id: context.key,
            item,
            particleIndex: batchIndex,
        })

        const velocity = vectorFrom(resolveParticleField(emitter.motion.velocity, context, backendContext.parameters))
        const forces = (emitter.simulation.forces ?? []).map(force =>
            resolveForce(force, context, backendContext))
        const simulationActive = Object.keys(emitter.simulation).length > 0
        const cloudOffset = emitter.kind === 'cloud'
            ? randomCloudOffset(emitter, localIndex, backendContext)
            : undefined
        const lifetime = resolveParticleField(emitter.motion.lifetime, context, backendContext.parameters)
        if (emitter.motion.lifetime !== undefined) validateLifetime(lifetime)
        const speed = resolveParticleField(emitter.motion.speed, context, backendContext.parameters) ?? (emitter.kind === 'path' ? 0.35 : 0)
        const segment = resolveParticleValue(emitter.motion.travel, backendContext.parameters) === 'segment'
            ? (path as LinearParticlePath).birthSegment(phase, speed) : undefined
        return {
            lifetime, segment,
            hit,
            context,
            emitter,
            phase,
            path,
            pathLength: path?.getLength() ?? 0,
            cloudOffset,
            velocity,
            simulationVelocity: velocity.clone(),
            simulationOffset: new THREE.Vector3(),
            turbulence: resolveParticleField(emitter.motion.turbulence, context, backendContext.parameters) ?? 0,
            turbulenceScale: resolveParticleValue(emitter.motion.turbulenceScale, backendContext.parameters) ?? 1,
            speed,
            spread: emitter.kind === 'path'
                ? resolveParticleField(emitter.options.spread, context, backendContext.parameters) ?? 0
                : 0,
            forces,
            drag: Math.max(0, resolveParticleValue(emitter.simulation.drag, backendContext.parameters) ?? 0),
            maxDelta: Math.max(0.001, resolveParticleValue(emitter.simulation.maxDelta, backendContext.parameters) ?? 0.05),
            simulationActive,
            batch,
            batchIndex,
        }
    }

    private updateParticle(particle: RuntimeParticle, time: number, delta: number): void {
        const life = this.life(particle, time)
        const position = particle.emitter.kind === 'path'
            ? this.pathPosition(particle, time)
            : this.cloudPosition(particle)
        if (particle.simulationActive) {
            if (particle.lifetime !== undefined) {
                const previousTime = particle.simulationTime ?? time
                const previous = this.life(particle, previousTime)
                const elapsed = Math.max(0, time - previousTime)
                const reset = particle.simulationTime === undefined || time < previousTime || life.age < previous.age || elapsed >= particle.lifetime
                if (reset) {
                    particle.simulationOffset.set(0, 0, 0)
                    particle.simulationVelocity.copy(particle.velocity)
                }
                const duration = reset ? life.age : Math.min(elapsed, life.age)
                // Bound work after a large clock jump; start at the latest birth.
                const steps = Math.min(128, Math.ceil(duration / particle.maxDelta))
                const step = steps ? Math.min(particle.maxDelta, duration / steps) : 0
                for (let i = 0; i < steps; i++) this.integrate(particle, position, step)
            } else this.integrate(particle, position, Math.min(delta, particle.maxDelta))
            particle.simulationTime = time
            position.add(particle.simulationOffset)
        } else if (particle.velocity.lengthSq() > 0) {
            position.addScaledVector(particle.velocity, life.age)
        }
        if (particle.turbulence !== 0) addTurbulence(position, particle, life.age)
        applyOrbit(position, particle, life.age, this.backendContext)
        const attribute = particle.batch.points.geometry.getAttribute('particleLife') as THREE.BufferAttribute
        attribute.setXYZ(particle.batchIndex, life.lifeLeft, life.opacity, this.visible(particle, time) ? 1 : 0)
        position.toArray(particle.batch.positions, particle.batchIndex * 3)
    }

    private pathPosition(particle: RuntimeParticle, time: number): THREE.Vector3 {
        if (!particle.path) return new THREE.Vector3()
        if (particle.pathLength <= 0) return particle.path.getPointAt(0)
        const age = this.life(particle, time).age
        const progress = particle.segment ? particle.phase : modulo(particle.phase + (age * particle.speed) / particle.pathLength, 1)
        const position = particle.path.getPointAt(progress)
        if (particle.spread !== 0) {
            const tangent = particle.segment?.tangent.clone() ?? particle.path.getTangentAt(progress).normalize()
            const side = tangent.clone().cross(Math.abs(tangent.y) < 0.9
                ? new THREE.Vector3(0, 1, 0)
                : new THREE.Vector3(1, 0, 0)).normalize()
            const up = tangent.clone().cross(side).normalize()
            const angle = particle.context.random * Math.PI * 2
            position.addScaledVector(side, Math.cos(angle) * particle.spread)
            position.addScaledVector(up, Math.sin(angle) * particle.spread)
        }
        if (particle.segment) position.addScaledVector(particle.segment.tangent, particle.speed * age)
        return position
    }

    private cloudPosition(particle: RuntimeParticle): THREE.Vector3 {
        const emitter = particle.emitter as CompiledCloudEmitter
        const resolved = this.backendContext.resolveTarget(emitter.cloud.target) ?? defaultTarget
        const radius = resolveCloudRadius(emitter, resolved, this.backendContext)
        return resolved.center.clone().add(particle.cloudOffset!.clone().multiply(radius))
    }

    private integrate(particle: RuntimeParticle, base: THREE.Vector3, delta: number): void {
        if (delta <= 0) return
        const acceleration = new THREE.Vector3()
        const current = base.clone().add(particle.simulationOffset)
        for (const force of particle.forces) {
            if (force.type === 'gravity') {
                acceleration.add(force.vector!)
                continue
            }
            const target = this.backendContext.resolveTarget(force.target ?? [0, 0, 0]).center
            const relative = target.clone().sub(current)
            const distance = relative.length()
            if (force.radius > 0 && distance > force.radius) continue
            if (distance <= 0.00001) continue
            if (force.type === 'attractor') {
                acceleration.addScaledVector(relative.normalize(), force.strength ?? 0)
            } else {
                const axis = force.vector ?? new THREE.Vector3(0, 1, 0)
                acceleration.addScaledVector(axis.clone().cross(relative).normalize(), force.strength ?? 0)
            }
        }
        particle.simulationVelocity.addScaledVector(acceleration, delta)
        if (particle.drag > 0) particle.simulationVelocity.multiplyScalar(Math.exp(-particle.drag * delta))
        particle.simulationOffset.addScaledVector(particle.simulationVelocity, delta)
    }
}

function createMotionPath(emitter: CompiledPathEmitter): ParticleMotionPath {
    const points = emitter.path.points.map(vectorFrom)
    const closed = emitter.path.closed ?? emitter.options.closed ?? false
    return emitter.options.interpolation === 'linear'
        ? new LinearParticlePath(points, closed)
        : new THREE.CatmullRomCurve3(points, closed, 'centripetal')
}

function resolveCount(emitter: CompiledParticleEmitter, context: ParticleBackendContext): number {
    const item = emitter.kind === 'path' ? emitter.path.item : emitter.cloud.item
    const source = emitter.options.count
    const value = typeof source === 'function'
        ? resolveParticleValue(source(Object.freeze({
            item,
            key: emitter.key,
            index: emitter.emitterIndex,
            emitterIndex: emitter.emitterIndex,
        })), context.parameters)
        : resolveParticleValue(source, context.parameters)
    return Math.max(0, Math.floor(value ?? (emitter.kind === 'path' ? 80 : 160)))
}

function resolveStyle(options: ParticleAppearanceOptions, context: ParticleBackendContext): ResolvedStyle {
    return {
        shape: resolveParticleValue(options.shape, context.parameters) ?? 'soft-disc',
        blending: resolveParticleValue(options.blending, context.parameters) ?? 'additive',
        depthWrite: resolveParticleValue(options.depthWrite, context.parameters) ?? false,
        sizeAttenuation: resolveParticleValue(options.sizeAttenuation, context.parameters) ?? true,
    }
}

function createBatch(key: string, style: ResolvedStyle, count: number, pixelRatio: number): RuntimeBatch {
    const geometry = new THREE.BufferGeometry()
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)
    const opacities = new Float32Array(count)
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3))
    geometry.setAttribute('particleSize', new THREE.BufferAttribute(sizes, 1))
    geometry.setAttribute('particleOpacity', new THREE.BufferAttribute(opacities, 1))
    const material = particleMaterial(style, pixelRatio)
    const points = new THREE.Points(geometry, material)
    points.name = `vx-particle-batch-${key}`
    points.frustumCulled = false
    points.userData.vxParticles = true
    points.userData.vxParticleAdapter = 'cpu'
    return { key, points, positions, hits: [], particles: [], count: 0 }
}

function writeAppearance(
    batch: RuntimeBatch,
    index: number,
    appearance: ParticleAppearanceOptions<any>,
    context: ParticleContext<any>,
    backendContext: ParticleBackendContext,
): void {
    const colorValue = resolveParticleField(appearance.color, context, backendContext.parameters) ?? 0x43c7ff
    const color = colorValue instanceof THREE.Color ? colorValue : new THREE.Color(colorValue as ParticleColor)
    ;(batch.points.geometry.attributes.color.array as Float32Array).set(color.toArray(), index * 3)
    ;(batch.points.geometry.attributes.particleSize.array as Float32Array)[index] = Math.max(
        0,
        resolveParticleField(appearance.size, context, backendContext.parameters) ?? 0.09,
    )
    ;(batch.points.geometry.attributes.particleOpacity.array as Float32Array)[index] = THREE.MathUtils.clamp(
        resolveParticleField(appearance.opacity, context, backendContext.parameters) ?? 0.88,
        0,
        1,
    )
}

function particleMaterial(style: ResolvedStyle, pixelRatio: number): THREE.ShaderMaterial {
    return new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: style.depthWrite,
        blending: style.blending === 'additive' ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexColors: true,
        fog: true,
        // `fog: true` makes Three.js refresh these uniforms before every
        // render. Keep them on the material even though the shader chunks are
        // compiled in as strings; otherwise a fogged scene fails at runtime
        // when WebGLRenderer tries to update `fogColor`.
        uniforms: THREE.UniformsUtils.merge([
            THREE.UniformsLib.fog,
            {
                pixelRatio: { value: pixelRatio },
                attenuationScale: { value: style.sizeAttenuation ? 300 : 1 },
            },
        ]),
        defines: style.shape === 'square'
            ? { PARTICLE_SHAPE_SQUARE: 1 }
            : style.shape === 'disc' ? { PARTICLE_SHAPE_DISC: 1 } : style.shape === 'glow' ? { PARTICLE_SHAPE_GLOW: 1 } : {},
        vertexShader,
        fragmentShader,
    })
}

function randomCloudOffset(
    emitter: CompiledCloudEmitter,
    index: number,
    context: ParticleBackendContext,
): THREE.Vector3 {
    const seed = resolveParticleValue(emitter.options.seed, context.parameters) ?? emitter.key
    const x = randomAt(seed, index, 11) * 2 - 1
    const y = randomAt(seed, index, 23) * 2 - 1
    const z = randomAt(seed, index, 37) * 2 - 1
    if ((emitter.options.shape ?? 'sphere') === 'box') {
        const result = new THREE.Vector3(x, y, z)
        if (emitter.options.distribution === 'surface') {
            const axis = Math.floor(randomAt(seed, index, 41) * 3)
            result.setComponent(axis, randomAt(seed, index, 43) < 0.5 ? -1 : 1)
        }
        return result
    }
    const direction = new THREE.Vector3(x, y, z)
    if (direction.lengthSq() < 0.00001) direction.set(0, 1, 0)
    direction.normalize()
    const radius = emitter.options.distribution === 'surface'
        ? 1
        : Math.cbrt(randomAt(seed, index, 47))
    return direction.multiplyScalar(radius)
}

function resolveCloudRadius(
    emitter: CompiledCloudEmitter,
    target: ResolvedParticleTarget,
    context: ParticleBackendContext,
): THREE.Vector3 {
    const configured = resolveParticleValue(emitter.cloud.radius ?? emitter.options.radius, context.parameters)
    if (configured === 'bounds' || (configured === undefined && typeof emitter.cloud.target === 'string')) {
        return target.radius.clone().multiplyScalar(1.2)
    }
    if (typeof configured === 'number') return new THREE.Vector3(configured, configured, configured)
    return configured ? vectorFrom(configured) : new THREE.Vector3(1, 1, 1)
}

function resolveForce(
    force: ParticleForce<any>,
    particle: ParticleContext<any>,
    context: ParticleBackendContext,
): RuntimeForce {
    if (force.type === 'gravity') {
        return {
            type: 'gravity',
            vector: vectorFrom(resolveParticleField(force.acceleration, particle, context.parameters)),
            radius: 0,
        }
    }
    const radius = Math.max(0, resolveParticleValue(force.radius, context.parameters) ?? 0)
    const axis = force.type === 'vortex' ? vectorFrom(force.axis ?? [0, 1, 0]).normalize() : undefined
    return {
        type: force.type,
        target: force.type === 'vortex' ? force.center ?? [0, 0, 0] : force.target,
        vector: axis,
        strength: resolveParticleField(force.strength, particle, context.parameters) ?? 0,
        radius,
    }
}

function applyOrbit(
    position: THREE.Vector3,
    particle: RuntimeParticle,
    time: number,
    context: ParticleBackendContext,
): void {
    const orbit = particle.emitter.motion.orbit
    if (!orbit) return
    const speed = resolveParticleField(orbit.speed, particle.context, context.parameters) ?? 0
    if (speed === 0) return
    const center = context.resolveTarget(orbit.center ?? [0, 0, 0]).center
    const axis = vectorFrom(orbit.axis ?? [0, 1, 0]).normalize()
    position.sub(center).applyAxisAngle(axis, speed * time).add(center)
}

function addTurbulence(position: THREE.Vector3, particle: RuntimeParticle, time: number): void {
    const seed = particle.context.random * Math.PI * 2
    const t = time * particle.turbulenceScale
    position.x += Math.sin(t * 1.17 + seed) * particle.turbulence
    position.y += Math.sin(t * 1.43 + seed * 1.7) * particle.turbulence
    position.z += Math.cos(t * 1.31 + seed * 2.3) * particle.turbulence
}

function vectorFrom(value: ParticleVector3Like | undefined): THREE.Vector3 {
    if (value instanceof THREE.Vector3) return value.clone()
    if (Array.isArray(value)) return new THREE.Vector3(value[0], value[1], value[2])
    if (value && typeof value === 'object') {
        const point = value as { x: number, y: number, z: number }
        return new THREE.Vector3(point.x, point.y, point.z)
    }
    return new THREE.Vector3()
}

function randomAt(seed: string | number, index: number, salt: number): number {
    let hash = 2166136261
    const value = `${seed}:${index}:${salt}`
    for (let offset = 0; offset < value.length; offset++) {
        hash ^= value.charCodeAt(offset)
        hash = Math.imul(hash, 16777619)
    }
    hash += hash << 13
    hash ^= hash >>> 7
    hash += hash << 3
    hash ^= hash >>> 17
    hash += hash << 5
    return (hash >>> 0) / 4294967296
}

function modulo(value: number, divisor: number): number {
    return ((value % divisor) + divisor) % divisor
}

/** Numeric motion fields may vary without changing slot topology or route ownership. */
function numericUpdateSignature(program: CompiledParticleProgram, context: ParticleBackendContext): string {
    const visited = new WeakMap<object, any>()
    const resolve = (value: any): any => {
        const resolved = resolveParticleValue(value, context.parameters)
        if (resolved !== value) return resolve(resolved)
        if (value && typeof value === 'object' && visited.has(value)) return visited.get(value)
        if (Array.isArray(value)) {
            const result: unknown[] = []
            visited.set(value, result)
            value.forEach(item => result.push(resolve(item)))
            return result
        }
        if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
            const result: Record<string, unknown> = {}
            visited.set(value, result)
            for (const [key, item] of Object.entries(value)) result[key] = resolve(item)
            return result
        }
        return value
    }
    return particleGraphSignature(createParticleNode('runtime', {}, {
        pixelRatio: context.pixelRatio,
        emitters: program.emitters.map(emitter => {
            const { speed, lifetime, ...motion } = emitter.motion
            return resolve({ ...emitter, motion })
        }),
    }))
}
