attribute vec4 pathMotion;
attribute vec4 segmentBirth;
attribute vec3 segmentTangent;
uniform bool segmentTravel;
float segmentVisible() {
    return !segmentTravel || abs(pathMotion.y) * particleAge() < segmentBirth.w ? 1.0 : 0.0;
}
uniform sampler2D pathMotionTexture;
uniform vec2 pathMotionTextureSize;
uniform float pathMotionCount;
uniform float pathMotionLength;
vec4 pathMotionVertex(float index) {
    vec2 pixel = vec2(mod(index, pathMotionTextureSize.x), floor(index / pathMotionTextureSize.x));
    return texture2D(pathMotionTexture, (pixel + 0.5) / pathMotionTextureSize);
}
vec3 pathMotionPosition() {
    if (segmentTravel) return segmentBirth.xyz + segmentTangent * pathMotion.y * particleAge();
    if (pathMotionLength <= 0.0) return pathMotionVertex(0.0).xyz;
    float distance = fract(pathMotion.x + particleAge() * pathMotion.y / pathMotionLength) * pathMotionLength;
    float low = 0.0;
    float high = pathMotionCount - 2.0;
    // At most 65536 vertices; binary search preserves exact segment boundaries.
    for (int step = 0; step < 16; step++) {
        if (low >= high) break;
        float middle = floor((low + high) * 0.5);
        if (pathMotionVertex(middle + 1.0).w <= distance) low = middle + 1.0;
        else high = middle;
    }
    vec4 a = pathMotionVertex(low);
    vec4 b = pathMotionVertex(low + 1.0);
    vec3 result = mix(a.xyz, b.xyz, (distance - a.w) / max(b.w - a.w, 0.0000001));
    vec3 tangent = normalize(b.xyz - a.xyz);
    vec3 side = normalize(cross(tangent, abs(tangent.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0)));
    vec3 up = normalize(cross(tangent, side));
    return result + pathMotion.z * (cos(pathMotion.w) * side + sin(pathMotion.w) * up);
}
