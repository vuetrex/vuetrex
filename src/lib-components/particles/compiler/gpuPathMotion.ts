import * as THREE from 'three'
import lifetimeShader from '../glsl/lifetime.glsl?raw'
import pathMotionShader from '../glsl/path-motion.glsl?raw'
import type { CompiledParticleEmitter, CompiledPathEmitter } from './types.js'

/** Keep unsupported motion on the CPU, without silently dropping authored effects. */
export function supportsGpuPathMotion(emitter: CompiledParticleEmitter): emitter is CompiledPathEmitter {
    return emitter.kind === 'path' && emitter.options.interpolation === 'linear'
        && emitter.path.points.length <= 65535
        && Object.keys(emitter.motion).every(key => ['speed', 'lifetime', 'travel'].includes(key))
        && Object.keys(emitter.simulation).every(key => key === 'backend')
}

interface PathParticle {
    readonly lifetime?: number
    readonly segment?: { position: THREE.Vector3; tangent: THREE.Vector3; remaining: number }
    readonly phase: number
    readonly speed: number
    readonly spread: number
    readonly angle: number
}

const samplers = new WeakMap<THREE.Object3D, (index: number) => THREE.Vector3 | undefined>()

/** On-demand CPU sampling for picking only; rendering never uploads moving positions. */
export function gpuParticlePosition(object: THREE.Object3D, index: number): THREE.Vector3 | undefined {
    return samplers.get(object)?.(index)
}

/** Owns a static route texture and attributes. Each frame changes just the clock uniform. */
export function attachGpuPathMotion(
    points: THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>,
    emitter: CompiledPathEmitter,
    particles: readonly PathParticle[],
    sample: (index: number, time: number) => THREE.Vector3,
    visible: (index: number, time: number) => boolean,
): { update(time: number): void; retire(time: number): void; refresh(particles: readonly PathParticle[]): void; dispose(): void } {
    const vertices = emitter.path.points.map(point => Array.isArray(point)
        ? new THREE.Vector3(point[0], point[1], point[2])
        : new THREE.Vector3((point as THREE.Vector3).x, (point as THREE.Vector3).y, (point as THREE.Vector3).z))
        .filter((point, index, all) => index === 0 || !point.equals(all[index - 1]))
    if (!vertices.length) vertices.push(new THREE.Vector3())
    if ((emitter.path.closed ?? emitter.options.closed ?? false)
        && vertices.length > 1 && !vertices[0].equals(vertices.at(-1)!)) vertices.push(vertices[0].clone())
    const width = Math.min(256, vertices.length)
    const height = Math.ceil(vertices.length / width)
    const data = new Float32Array(width * height * 4)
    let length = 0
    vertices.forEach((point, index) => {
        if (index) length += point.distanceTo(vertices[index - 1])
        data.set([point.x, point.y, point.z, length], index * 4)
    })
    const segmentTravel = particles.some(particle => !!particle.segment)
    const texture = segmentTravel ? undefined : new THREE.DataTexture(data, width, height, THREE.RGBAFormat, THREE.FloatType)
    if (texture) texture.needsUpdate = true
    const clock = { value: 0 }
    Object.assign(points.material.uniforms, {
        pathMotionTime: clock,
        particleRetiredAt: { value: -1 },
        segmentTravel: { value: segmentTravel },
        pathMotionTexture: { value: texture ?? null },
        pathMotionTextureSize: { value: new THREE.Vector2(width, height) },
        pathMotionCount: { value: vertices.length },
        pathMotionLength: { value: length },
    })
    const attributes = new Float32Array(particles.length * 4)
    let spread = 0
    particles.forEach((particle, index) => {
        attributes.set([particle.phase, particle.speed, particle.spread, particle.angle], index * 4)
        spread = Math.max(spread, Math.abs(particle.spread))
    })
    points.geometry.setAttribute('pathMotion', new THREE.BufferAttribute(attributes, 4))
    points.geometry.boundingBox = new THREE.Box3().setFromPoints(vertices).expandByScalar(spread)
    points.geometry.boundingSphere = points.geometry.boundingBox.getBoundingSphere(new THREE.Sphere())
    const lifetimes = new THREE.BufferAttribute(new Float32Array(particles.length * 2), 2)
    const births = new THREE.BufferAttribute(new Float32Array(particles.length * 4), 4)
    const tangents = new THREE.BufferAttribute(new Float32Array(particles.length * 3), 3)
    points.geometry.setAttribute('particleLifetime', lifetimes)
    points.geometry.setAttribute('segmentBirth', births)
    points.geometry.setAttribute('segmentTangent', tangents)
    const refresh = (slots: readonly PathParticle[]) => {
        slots.forEach((particle, index) => {
            lifetimes.setXY(index, particle.lifetime ?? 0, particle.phase * (particle.lifetime ?? 0))
            points.geometry.attributes.pathMotion.setXYZW(index, particle.phase, particle.speed, particle.spread, particle.angle)
            if (particle.segment) {
                const tangent = particle.segment.tangent
                const side = tangent.clone().cross(Math.abs(tangent.y) < 0.9 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0)).normalize()
                const up = tangent.clone().cross(side).normalize()
                const birth = particle.segment.position.clone()
                    .addScaledVector(side, Math.cos(particle.angle) * particle.spread)
                    .addScaledVector(up, Math.sin(particle.angle) * particle.spread)
                births.setXYZW(index, birth.x, birth.y, birth.z, particle.segment.remaining)
                tangents.setXYZ(index, tangent.x, tangent.y, tangent.z)
            }
        })
        for (const attribute of [lifetimes, births, tangents, points.geometry.attributes.pathMotion]) attribute.needsUpdate = true
    }
    refresh(particles)
    points.material.defines.GPU_PATH_MOTION = 1
    points.material.vertexShader = lifetimeShader + pathMotionShader + points.material.vertexShader
    points.userData.vxParticleAdapter = 'gpu-path'
    const position = points.geometry.getAttribute('position') as THREE.BufferAttribute
    const pickingPositions = new Float32Array(particles.length * 3)
    const originalRaycast = points.raycast
    const pickBounds = new THREE.Sphere()
    // Three's Points raycaster reads CPU positions. Evaluate only when a pick is requested,
    // keeping the GPU's static position buffer and its upload version untouched.
    points.raycast = function (raycaster, intersects) {
        if (this.userData.vxConnectorOutput && !this.userData.vxConnectorOwner) return
        pickBounds.copy(this.geometry.boundingSphere!).applyMatrix4(this.matrixWorld)
        pickBounds.radius += raycaster.params.Points.threshold
        if (!raycaster.ray.intersectsSphere(pickBounds)) return
        for (let index = 0; index < particles.length; index++) sample(index, clock.value).toArray(pickingPositions, index * 3)
        const original = position.array
        position.array = pickingPositions
        try {
            const hits: THREE.Intersection[] = []
            originalRaycast.call(this, raycaster, hits)
            intersects.push(...hits.filter(hit => hit.index !== undefined && visible(hit.index, clock.value)))
        }
        finally { position.array = original }
    }
    samplers.set(points, index => index >= 0 && index < particles.length && visible(index, clock.value) ? sample(index, clock.value) : undefined)
    let disposed = false
    return {
        update(time) { clock.value = time },
        retire(time) { points.material.uniforms.particleRetiredAt.value = time },
        refresh,
        dispose() {
            if (disposed) return
            disposed = true
            samplers.delete(points)
            points.raycast = originalRaycast
            texture?.dispose()
        },
    }
}
