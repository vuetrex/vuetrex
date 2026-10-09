// Raw imports preserve Three.js shader-chunk includes for runtime expansion.
declare module '*.glsl?raw' {
    const source: string
    export default source
}
