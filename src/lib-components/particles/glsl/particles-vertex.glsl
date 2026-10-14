attribute float particleSize;
#ifndef GPU_PATH_MOTION
attribute vec3 particleLife;
vec3 particleState() { return particleLife; }
vec3 pathMotionPosition() { return position; }
#endif
attribute float particleOpacity;
varying vec3 vColor;
varying float vOpacity;
uniform float pixelRatio;
uniform float attenuationScale;
#include <fog_pars_vertex>
void main() {
    vColor = color;
    vec3 life = particleState();
#ifdef GPU_PATH_MOTION
    life.z *= segmentVisible();
#endif
    vOpacity = particleOpacity * life.y * life.z;
    vec4 mvPosition = modelViewMatrix * vec4(pathMotionPosition(), 1.0);
    gl_Position = projectionMatrix * mvPosition;
    float attenuation = attenuationScale > 1.0
        ? attenuationScale / max(0.001, -mvPosition.z)
        : 1.0;
    gl_PointSize = max(1.0, particleSize * life.x * pixelRatio * attenuation);
    #include <fog_vertex>
}
