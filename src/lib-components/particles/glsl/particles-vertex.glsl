attribute float particleSize;
attribute float particleOpacity;
varying vec3 vColor;
varying float vOpacity;
uniform float pixelRatio;
uniform float attenuationScale;
#include <fog_pars_vertex>
void main() {
    vColor = color;
    vOpacity = particleOpacity;
    vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float attenuation = attenuationScale > 1.0
        ? attenuationScale / max(0.001, -mvPosition.z)
        : 1.0;
    gl_PointSize = max(1.0, particleSize * pixelRatio * attenuation);
    #include <fog_vertex>
}
