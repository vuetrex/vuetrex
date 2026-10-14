attribute vec2 particleLifetime;
uniform float pathMotionTime;
uniform float particleRetiredAt;
float particleAge() {
    if (particleLifetime.x <= 0.0) return pathMotionTime;
    float clock = particleRetiredAt < 0.0 ? pathMotionTime : min(pathMotionTime, particleRetiredAt);
    float birth = floor((clock + particleLifetime.y) / particleLifetime.x) * particleLifetime.x - particleLifetime.y;
    return pathMotionTime - birth;
}
vec3 particleState() {
    if (particleLifetime.x <= 0.0) return vec3(1.0, 1.0, particleRetiredAt < 0.0 ? 1.0 : 0.0);
    float age = particleAge();
    float left = max(0.0, 1.0 - age / particleLifetime.x);
    return vec3(left, smoothstep(0.0, 0.12, left) * min(1.0, left * 6.0), age < particleLifetime.x ? 1.0 : 0.0);
}
