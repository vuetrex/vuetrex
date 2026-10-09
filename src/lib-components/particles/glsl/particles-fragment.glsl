varying vec3 vColor;
varying float vOpacity;
#include <fog_pars_fragment>
void main() {
    float distanceFromCenter = length(gl_PointCoord - vec2(0.5));
    #if defined(PARTICLE_SHAPE_SQUARE)
    float coverage = 1.0;
    #elif defined(PARTICLE_SHAPE_DISC)
    float coverage = 1.0 - smoothstep(0.46, 0.5, distanceFromCenter);
    #else
    float coverage = 1.0 - smoothstep(0.12, 0.5, distanceFromCenter);
    #endif
    if (coverage <= 0.0) discard;
    gl_FragColor = vec4(vColor, vOpacity * coverage);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
}
