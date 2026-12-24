// Flat Depth - per-canvas finish: edge anti-aliasing, a small bloom, soft highlight shoulder, dither.
// input 0 = canvas, input 1 = blurred canvas
uniform vec4 uPost;   // x bloom amount, y bloom threshold, z 1 = on, w gain of this surface (match walls to the dimmer floor)
out vec4 fragColor;

float luma(vec3 c){ return dot(c, vec3(0.299, 0.587, 0.114)); }

void main(){
    vec2 uv = vUV.st;
    vec2 px = uTD2DInfos[0].res.xy;
    vec3 cM = texture(sTD2DInputs[0], uv).rgb;
    vec3 col = cM;
    if(uPost.z > 0.5){
        vec3 cNW = texture(sTD2DInputs[0], uv + vec2(-1., -1.) * px).rgb;
        vec3 cNE = texture(sTD2DInputs[0], uv + vec2(1., -1.) * px).rgb;
        vec3 cSW = texture(sTD2DInputs[0], uv + vec2(-1., 1.) * px).rgb;
        vec3 cSE = texture(sTD2DInputs[0], uv + vec2(1., 1.) * px).rgb;
        float lNW = luma(cNW), lNE = luma(cNE), lSW = luma(cSW), lSE = luma(cSE), lM = luma(cM);
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE)));
        float lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        vec2 dir = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
        float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        float rmin = 1. / (min(abs(dir.x), abs(dir.y)) + red);
        dir = clamp(dir * rmin, vec2(-8.), vec2(8.)) * px;
        vec3 a = 0.5 * (texture(sTD2DInputs[0], uv + dir * (1. / 3. - 0.5)).rgb + texture(sTD2DInputs[0], uv + dir * (2. / 3. - 0.5)).rgb);
        vec3 b = a * 0.5 + 0.25 * (texture(sTD2DInputs[0], uv + dir * -0.5).rgb + texture(sTD2DInputs[0], uv + dir * 0.5).rgb);
        float lB = luma(b);
        col = (lB < lMin || lB > lMax) ? a : b;
        vec3 bl = texture(sTD2DInputs[1], uv).rgb;
        col += max(bl - uPost.y, 0.) * uPost.x;
        // soft shoulder so sun patches and light bars roll off instead of clipping
        vec3 sh = 1. - exp(-col * 1.15);
        col = mix(col, 0.72 + (sh - 0.563) * 0.95, smoothstep(0.55, 1.0, col));
        col *= uPost.w;
        col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.;
    }
    fragColor = TDOutputSwizzle(vec4(max(col, 0.), 1.0));
}
