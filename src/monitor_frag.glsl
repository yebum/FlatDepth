// Flat Depth - operator monitor, 1920 x 1080: what goes out, the 3D view, a short status, one row of buttons.
// inputs: 0 walls strip, 1 floor, 2 3D view, 3 status text, 4 button labels, 5 visitor's eye view
// The rectangles below must match monitor_panel (the click handling).
uniform vec4 uB[16];   // buttons: unused, x0, x1, lit
out vec4 fragColor;

bool inRect(vec2 p, vec4 r, out vec2 uv){
    uv = (p - r.xy) / r.zw;
    return uv.x >= 0. && uv.x <= 1. && uv.y >= 0. && uv.y <= 1.;
}

void main(){
    vec2 p = vUV.st * vec2(1920., 1080.);
    const vec4 RW = vec4(20., 636., 1880., 424.);   // walls going out: left | front | right
    const vec4 RF = vec4(20., 106., 500., 513.);    // floor going out
    const vec4 RV = vec4(536., 106., 560., 513.);   // 3D view
    const vec4 RE = vec4(1112., 106., 788., 513.);  // visitor's eye view (pink frame = the pink pyramid in the 3D view)
    const vec4 RS = vec4(542., 371., 300., 242.);   // status, over the 3D view's top-left corner
    vec3 col = vec3(0.05, 0.052, 0.06);
    vec2 uv;
    if(inRect(p, RW, uv)){
        col = texture(sTD2DInputs[0], uv).rgb;
        float s = min(abs(uv.x - 0.33615), abs(uv.x - 0.66385)) * RW.z;
        if(s < 1.0 && fract(p.y / 12.) < 0.5) col = vec3(1.0, 0.85, 0.3);
    }
    else if(inRect(p, RF, uv)) col = texture(sTD2DInputs[1], uv).rgb;
    else if(inRect(p, RV, uv)){
        col = texture(sTD2DInputs[2], uv).rgb;
        vec2 suv;
        if(inRect(p, RS, suv)) col = col * 0.35 + texture(sTD2DInputs[3], suv).rgb;
    }
    else if(inRect(p, RE, uv)){
        col = texture(sTD2DInputs[5], uv).rgb;
        vec2 d = min(uv, 1. - uv) * RE.zw;
        if(min(d.x, d.y) < 2.) col = vec3(1.0, 0.55, 0.78);
    }
    // one row of buttons
    if(p.y > 20. && p.y < 76.){
        for(int i = 0; i < 16; i++){
            vec4 b = uB[i];
            if(b.z <= b.y) continue;
            if(p.x > b.y && p.x < b.z){
                bool edge = p.x < b.y + 1.5 || p.x > b.z - 1.5 || p.y < 21.5 || p.y > 74.5;
                col = b.w > 0.5 ? (edge ? vec3(0.30, 0.95, 0.60) : vec3(0.09, 0.36, 0.26)) : (edge ? vec3(0.28, 0.30, 0.34) : vec3(0.11, 0.12, 0.14));
            }
        }
        vec2 luv = (p - vec2(20., 20.)) / vec2(1880., 56.);
        if(luv.x > 0. && luv.x < 1.) col += texture(sTD2DInputs[4], luv).rgb;
    }
    fragColor = TDOutputSwizzle(vec4(col, 1.0));
}
