// Flat Depth - operator monitor, 1920 x 1080. Shows everything that leaves TouchDesigner on one screen.
// inputs: 0 walls strip, 1 floor, 2 visitor eye view, 3 observer view, 4 status text
out vec4 fragColor;

bool inRect(vec2 p, vec4 r, out vec2 uv){
    uv = (p - r.xy) / r.zw;
    return uv.x >= 0. && uv.x <= 1. && uv.y >= 0. && uv.y <= 1.;
}
float frame(vec2 p, vec4 r){
    vec2 d = abs(p - (r.xy + r.zw * 0.5)) - r.zw * 0.5;
    float o = max(d.x, d.y);
    return (o > 0. && o < 2.) ? 1. : 0.;
}

void main(){
    vec2 p = vUV.st * vec2(1920., 1080.);
    vec4 R0 = vec4(20., 626., 1880., 434.);    // walls: left | front | right
    vec4 R1 = vec4(20., 96., 500., 513.);      // floor
    vec4 R2 = vec4(540., 238., 670., 371.);    // visitor eye view
    vec4 R3 = vec4(1230., 238., 670., 371.);   // observer view
    vec4 R4 = vec4(540., 96., 1360., 126.);    // status
    vec3 col = vec3(0.055, 0.058, 0.066);
    vec2 uv;
    if(inRect(p, R0, uv)){
        col = texture(sTD2DInputs[0], uv).rgb;
        // where the strip is cut into the three walls
        float s = min(abs(uv.x - 0.33615), abs(uv.x - 0.66385)) * R0.z;
        if(s < 1.0 && fract(p.y / 12.) < 0.5) col = vec3(1.0, 0.85, 0.3);
    }
    else if(inRect(p, R1, uv)) col = texture(sTD2DInputs[1], uv).rgb;
    else if(inRect(p, R2, uv)) col = texture(sTD2DInputs[2], uv).rgb;
    else if(inRect(p, R3, uv)) col = texture(sTD2DInputs[3], uv).rgb;
    else if(inRect(p, R4, uv)) col = vec3(0.085, 0.09, 0.10) + texture(sTD2DInputs[4], uv).rgb;
    float f = frame(p, R0) + frame(p, R1) + frame(p, R2) + frame(p, R3) + frame(p, R4);
    col = mix(col, vec3(0.30, 0.32, 0.36), clamp(f, 0., 1.));
    fragColor = TDOutputSwizzle(vec4(col, 1.0));
}
