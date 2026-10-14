// Serve with the repository Vite dev server and open /test/browser/particle-lifetimes.html.
import * as THREE from 'three'
import { ComposerController } from '../../src/lib-components/three/postprocessing/ComposerController.ts'
import { particles } from '../../src/lib-components/particles/index.ts'
import { compileParticles } from '../../src/lib-components/particles/compiler/evaluator.ts'
import { CpuParticleBackend } from '../../src/lib-components/particles/compiler/cpuBackend.ts'
const output = document.querySelector('#result')!
try {
    const renderer = new THREE.WebGLRenderer({ antialias: false })
    renderer.setSize(256, 256)
    renderer.setClearColor(0x000000, 0)
    const errors: string[] = []
    renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
        errors.push(gl.getProgramInfoLog(program) ?? '', gl.getShaderInfoLog(vertex) ?? '', gl.getShaderInfoLog(fragment) ?? '')
    }
    const camera = new THREE.OrthographicCamera(-1, 6, 6, -1, 0.1, 100)
    camera.position.set(2, 2, 10)
    camera.lookAt(2, 2, 0)
    const target = new THREE.WebGLRenderTarget(256, 256)
    renderer.setRenderTarget(target)
    const context = { parameters: {}, pixelRatio: 1, resolveTarget: () => ({ center: new THREE.Vector3(), radius: new THREE.Vector3(1, 1, 1) }) }
    const cases: Array<Record<string, unknown>> = []
    const composer = new ComposerController(renderer, new THREE.Scene(), camera, 256, 256)
    const render = (backend: CpuParticleBackend, time: number, bloom: boolean) => {
        backend.update(time, 0)
        const scene = new THREE.Scene()
        scene.fog = new THREE.Fog(0x103040, 0, 30)
        scene.add(backend.object)
        const points = backend.object.children[0] as THREE.Points<THREE.BufferGeometry, THREE.ShaderMaterial>
        const original = points.material
        if (bloom) points.material = (composer as any).emissionMaterial(original, 0.1, 0.8, points)
        renderer.render(scene, camera)
        points.material = original
        const data = new Uint8Array(256 * 256 * 4)
        renderer.readRenderTargetPixels(target, 0, 0, 256, 256, data)
        return data
    }
    for (const shape of ['soft-disc', 'disc', 'square', 'glow'] as const)
    for (const bloom of [false, true])
    for (const travel of ['path', 'segment'] as const) for (const speed of [1, -1]) {
        const source = particles.path([[0, 0, 0], [0, 4, 0], [4, 4, 0]], { count: 4, interpolation: 'linear', spread: 0.03 })
            .motion({ speed, lifetime: 4, travel })
            .appearance({ shape, size: 30, sizeAttenuation: false, opacity: 0.7 })
        const cpu = new CpuParticleBackend(compileParticles(source), context)
        const gpu = new CpuParticleBackend(compileParticles(source), context, true)
        for (const time of [0, 0.125, 0.999, 1, 2, 3, 3.99, 4, 8]) {
            const pixels = [cpu, gpu].map(backend => render(backend, time, bloom))
            let max = 0, differences = 0
            pixels[0].forEach((value, i) => { const d = Math.abs(value - pixels[1][i]); max = Math.max(max, d); if (d > 2) differences++ })
            cases.push({ shape, bloom, travel, speed, time, maxChannelDifference: max, channelsOverTolerance: differences, litChannels: pixels[0].filter(value => value > 0).length })
        }
        cpu.retire(8.25); gpu.retire(8.25)
        for (const time of [9.5, 12]) {
            const pixels = [cpu, gpu].map(backend => render(backend, time, bloom))
            let max = 0; pixels[0].forEach((value, i) => max = Math.max(max, Math.abs(value - pixels[1][i])))
            cases.push({ shape, bloom, travel, speed, retirementTime: time, maxChannelDifference: max })
        }
        cpu.dispose(); gpu.dispose()
    }
    composer.destroy(); target.dispose(); renderer.dispose()
    const passed = !errors.length && cases.every(result => Number(result.maxChannelDifference) <= 2)
        && cases.some(result => Number(result.litChannels) > 0)
    output.textContent = JSON.stringify({ passed, shaderErrors: errors, comparisonCount: cases.length,
        maximumChannelDifference: Math.max(...cases.map(result => Number(result.maxChannelDifference))), cases }, null, 2)
} catch (error) { output.textContent = String(error) }
