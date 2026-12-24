// Flat Depth - projector mapping: corner pin (projective), edge mask, test pattern. One per projector.
// input 0 = finished canvas of this surface
uniform vec4 uC0;    // bottom-left xy, bottom-right xy   (0..1 of the projector frame)
uniform vec4 uC1;    // top-right xy, top-left xy
uniform vec4 uMask;  // crop from left, right, bottom, top (0..1 of the surface)
uniform vec4 uOpt;   // feather, test pattern, face index, brightness
uniform vec4 uSize;  // surface width m, height m
out vec4 fragColor;

// unit square -> quad (p0 = (0,0), p1 = (1,0), p2 = (1,1), p3 = (0,1))
mat3 sq2quad(vec2 p0, vec2 p1, vec2 p2, vec2 p3){
    vec2 d1 = p1 - p2, d2 = p3 - p2, s = p0 - p1 + p2 - p3;
    float den = d1.x * d2.y - d2.x * d1.y;
    float g = (s.x * d2.y - d2.x * s.y) / den;
    float h = (d1.x * s.y - s.x * d1.y) / den;
    return mat3(p1.x - p0.x + g * p1.x, p1.y - p0.y + g * p1.y, g,
                p3.x - p0.x + h * p3.x, p3.y - p0.y + h * p3.y, h,
                p0.x, p0.y, 1.);
}
float ln(float x, float period, float w, float aa){ float d = abs(fract(x / period + 0.5) - 0.5) * period; return 1. - smoothstep(w, w + aa, d); }

void main(){
    vec3 q = inverse(sq2quad(uC0.xy, uC0.zw, uC1.xy, uC1.zw)) * vec3(vUV.st, 1.);
    vec2 uv = q.xy / q.z;
    vec2 fw = fwidth(uv);
    vec3 col = vec3(0.);
    if(q.z > 0.){
        // inside the quad, with a one pixel soft edge
        vec2 e = min(uv, 1. - uv) / max(fw, vec2(1e-6));
        float inside = clamp(min(e.x, e.y) + 0.5, 0., 1.);
        if(inside > 0.){
            vec2 cuv = clamp(uv, 0., 1.);
            if(uOpt.y < 0.5) col = texture(sTD2DInputs[0], cuv).rgb;
            else {
                vec2 m = cuv * uSize.xy;                 // metres on the real surface
                vec2 am = fw * uSize.xy;
                int f = int(uOpt.z + 0.5);
                vec3 tint = f == 0 ? vec3(1.0, 0.85, 0.3) : f == 1 ? vec3(0.3, 0.9, 1.0) : f == 2 ? vec3(1.0, 0.4, 0.8) : vec3(0.4, 1.0, 0.5);
                col = vec3(0.045);
                col += vec3(0.25) * max(ln(m.x, 0.25, 0.002, am.x), ln(m.y, 0.25, 0.002, am.y));
                col += tint * 0.8 * max(ln(m.x, 1.0, 0.006, am.x), ln(m.y, 1.0, 0.006, am.y));
                vec2 c = m - uSize.xy * 0.5;
                col += vec3(1.0) * (1. - smoothstep(0.006, 0.006 + am.x, abs(length(c) - 0.5)));
                col += vec3(1.0) * max((1. - smoothstep(0.004, 0.004 + am.x, abs(c.x))) * step(abs(c.y), 0.7), (1. - smoothstep(0.004, 0.004 + am.y, abs(c.y))) * step(abs(c.x), 0.7));
                vec2 bd = min(m, uSize.xy - m);
                col = mix(col, vec3(1.0), 1. - smoothstep(0.015, 0.015 + am.x, min(bd.x, bd.y)));
                // corner marks: 1 bar bottom-left, 2 bottom-right, 3 top-right, 4 top-left
                vec2 cm = vec2(m.x < uSize.x * 0.5 ? m.x : uSize.x - m.x, m.y < uSize.y * 0.5 ? m.y : uSize.y - m.y);
                float nb = (m.y < uSize.y * 0.5) ? (m.x < uSize.x * 0.5 ? 1. : 2.) : (m.x < uSize.x * 0.5 ? 4. : 3.);
                if(cm.y > 0.08 && cm.y < 0.22 && cm.x > 0.08 && cm.x < 0.08 + nb * 0.07 && fract((cm.x - 0.08) / 0.07) < 0.6) col = tint;
            }
            // edge mask in surface space, so it follows the corner pin
            float ft = max(uOpt.x, 1e-4);
            float mk = smoothstep(uMask.x, uMask.x + ft, cuv.x) * smoothstep(uMask.y, uMask.y + ft, 1. - cuv.x)
                     * smoothstep(uMask.z, uMask.z + ft, cuv.y) * smoothstep(uMask.w, uMask.w + ft, 1. - cuv.y);
            if(uMask.x <= 0.) mk /= max(smoothstep(0., ft, cuv.x), 1e-4);
            if(uMask.y <= 0.) mk /= max(smoothstep(0., ft, 1. - cuv.x), 1e-4);
            if(uMask.z <= 0.) mk /= max(smoothstep(0., ft, cuv.y), 1e-4);
            if(uMask.w <= 0.) mk /= max(smoothstep(0., ft, 1. - cuv.y), 1e-4);
            col *= clamp(mk, 0., 1.) * inside * uOpt.w;
        }
    }
    fragColor = TDOutputSwizzle(vec4(col, 1.0));
}
