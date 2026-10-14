varying vec3 vColor;
varying float vOpacity;
#include <fog_pars_fragment>
void main() {
    float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
    #if defined(PARTICLE_SHAPE_SQUARE)
    float coverage = 1.0;
    #elif defined(PARTICLE_SHAPE_DISC)
    float coverage = 1.0 - smoothstep(0.46, 0.5, distanceFromCenter);
    #elif defined(PARTICLE_SHAPE_GLOW)
    float core = 1.0 - smoothstep(0.0, 0.16, distanceFromCenter);
    float halo = 1.0 - smoothstep(0.08, 0.3, distanceFromCenter);
    float coverage = core * 0.8 + halo * 0.34;
    #else
    float coverage = 1.0 - smoothstep(0.12, 0.5, distanceFromCenter);
    #endif
    if (coverage <= 0.0 || vOpacity <= 0.0) discard;
    vec3 outputColor = vColor;
    #ifdef PARTICLE_SHAPE_GLOW
    outputColor *= 0.72 + core * 1.35;
    #endif
    #ifdef VX_PARTICLE_BLOOM
    float luminance = dot(outputColor, vec3(0.2126, 0.7152, 0.0722));
    outputColor = luminance >= vxBloomThreshold ? outputColor * vxBloomGain : vec3(0.0);
    #endif
    gl_FragColor = vec4(outputColor, vOpacity * coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}
