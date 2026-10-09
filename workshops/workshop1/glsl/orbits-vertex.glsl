attribute vec4 orbitData;
attribute float particleSize;
attribute float particleOpacity;
uniform float orbitTime;
uniform float pixelRatio;
uniform vec3 ringPlane;
varying vec3 vColor;
varying float vOpacity;
#include <fog_pars_vertex>
void main() {
  float angle = orbitData.y + orbitTime * orbitData.z;
  float z = orbitData.x * sin(angle);
  vec3 pos = vec3(orbitData.x * cos(angle), ringPlane.x + z * ringPlane.y + orbitData.w, z * ringPlane.z);
  vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  gl_PointSize = max(1.0, particleSize * pixelRatio * 300.0 / max(0.001, -mvPosition.z));
  vColor = color;
  vOpacity = particleOpacity;
  #include <fog_vertex>
}
