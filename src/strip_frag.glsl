// Flat Depth - output for MadMapper. Joins the surfaces side by side at a fixed size, unwarped.
// walls = left, front, right canvases, 4.0 + 3.9 + 4.0 m wide and 2.75 m high. floor = one canvas, 3.9 x 4.0 m.
uniform vec4 uSeg;   // widths of the segments in metres (unused = 0), w = height in metres
uniform vec4 uOpt;   // x test pattern, y brightness
out vec4 fragColor;

float ln(float x, float period, float w, float aa){ float d = abs(fract(x / period + 0.5) - 0.5) * period; return 1. - smoothstep(w, w + aa, d); }

void main(){
    float total = uSeg.x + uSeg.y + uSeg.z;
    float xm = vUV.s * total;
    int seg = 0; float x0 = 0., wseg = uSeg.x;
    if(xm > uSeg.x && uSeg.y > 0.){ seg = 1; x0 = uSeg.x; wseg = uSeg.y; }
    if(xm > uSeg.x + uSeg.y && uSeg.z > 0.){ seg = 2; x0 = uSeg.x + uSeg.y; wseg = uSeg.z; }
    vec2 uv = vec2((xm - x0) / wseg, vUV.t);
    vec3 col;
    if(uOpt.x < 0.5){
#if TD_NUM_2D_INPUTS > 2
        col = seg == 0 ? texture(sTD2DInputs[0], uv).rgb : seg == 1 ? texture(sTD2DInputs[1], uv).rgb : texture(sTD2DInputs[2], uv).rgb;
#else
        col = texture(sTD2DInputs[0], uv).rgb;
#endif
    } else {
        vec2 m = vec2(xm - x0, vUV.t * uSeg.w);
        vec2 sz = vec2(wseg, uSeg.w);
        vec2 am = vec2(total, uSeg.w) / uTDOutputInfo.res.zw;
        bool isFloor = uSeg.y <= 0.;
        vec3 tint = isFloor ? vec3(0.4, 1.0, 0.5) : seg == 0 ? vec3(0.3, 0.9, 1.0) : seg == 1 ? vec3(1.0, 0.85, 0.3) : vec3(1.0, 0.4, 0.8);
        col = vec3(0.045);
        col += vec3(0.25) * max(ln(m.x, 0.25, 0.002, am.x), ln(m.y, 0.25, 0.002, am.y));
        col += tint * 0.8 * max(ln(m.x, 1.0, 0.006, am.x), ln(m.y, 1.0, 0.006, am.y));
        vec2 c = m - sz * 0.5;
        col += vec3(1.0) * (1. - smoothstep(0.006, 0.006 + am.x, abs(length(c) - 0.5)));
        col += vec3(1.0) * max((1. - smoothstep(0.004, 0.004 + am.x, abs(c.x))) * step(abs(c.y), 0.7), (1. - smoothstep(0.004, 0.004 + am.y, abs(c.y))) * step(abs(c.x), 0.7));
        vec2 bd = min(m, sz - m);
        col = mix(col, tint, 1. - smoothstep(0.02, 0.02 + am.x, min(bd.x, bd.y)));
        // bars near the top: 1 = left wall, 2 = front, 3 = right wall (floor: 4)
        float nb = isFloor ? 4. : float(seg) + 1.;
        vec2 q = vec2(m.x - 0.1, sz.y - m.y - 0.1);
        if(q.y > 0. && q.y < 0.16 && q.x > 0. && q.x < nb * 0.08 && fract(q.x / 0.08) < 0.6) col = tint;
    }
    fragColor = TDOutputSwizzle(vec4(col * uOpt.y, 1.0));
}
