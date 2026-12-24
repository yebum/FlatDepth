// ---------------------------------------------------------------- shading helpers
float vn(vec2 p){
    vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
    return mix(mix(h1(i), h1(i + vec2(1., 0.)), f.x), mix(h1(i + vec2(0., 1.)), h1(i + vec2(1., 1.)), f.x), f.y);
}
float gline(float x, float period, float w, float aa){
    float d = abs(fract(x / period + 0.5) - 0.5) * period;
    return 1. - smoothstep(w, w + aa, d);
}
// distance to the nearest lattice line lying in the surface
float lineD(vec3 p, vec3 n, float period){
    vec3 an = abs(n); vec3 d = abs(fract(p / period + 0.5) - 0.5) * period; float r = 1e3;
    if(an.x < 0.5) r = min(r, d.x);
    if(an.y < 0.5) r = min(r, d.y);
    if(an.z < 0.5) r = min(r, d.z);
    return r;
}
float core(float d, float w, float aa){ return 1. - smoothstep(w, w + aa, d); }
float sshadow(vec3 ro, vec3 rd){
    float res = 1., t = 0.04; vec3 l;
    for(int i = 0; i < 16; i++){
        float d = furn(ro + rd * t, l).x;
        res = min(res, 7. * d / t);
        t += clamp(d, 0.03, 0.3);
        if(res < 0.02 || t > 3.) break;
    }
    return clamp(res, 0., 1.);
}
float roomD(vec3 p){
    float d = min(min(p.y, HC - p.y), HW - abs(p.x));
    if(S_BREAK < 0.) d = min(d, p.z);
    if(FURN_ON){ vec3 l; d = min(d, furn(p, l).x); }
    return d;
}
float roomAO(vec3 p, vec3 n){
    float o = 0., sc = 1.;
    for(int i = 1; i <= 4; i++){
        float hh = 0.03 + 0.11 * float(i);
        o += (hh - roomD(p + n * hh)) * sc; sc *= 0.72;
    }
    return clamp(1. - 1.25 * o, 0., 1.);
}
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0., 1.)); }
float handSDF(vec2 u){
    vec2 q = abs(u - vec2(0., -0.035)) - vec2(0.05, 0.045);
    float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - 0.02;
    d = min(d, sdSeg(u, vec2(-0.048, 0.02), vec2(-0.052, 0.085)) - 0.0135);
    d = min(d, sdSeg(u, vec2(-0.016, 0.02), vec2(-0.017, 0.110)) - 0.014);
    d = min(d, sdSeg(u, vec2(0.016, 0.02), vec2(0.017, 0.104)) - 0.014);
    d = min(d, sdSeg(u, vec2(0.048, 0.02), vec2(0.052, 0.078)) - 0.013);
    d = min(d, sdSeg(u, vec2(-0.062, -0.05), vec2(-0.105, 0.0)) - 0.0145);
    return d;
}
float rectM(vec2 p, vec2 c, vec2 hs, float aa){ vec2 q = abs(p - c) - hs; return 1. - smoothstep(0., aa, max(q.x, q.y)); }

// colour (rgb) and gloss (a) of a furniture material
vec4 furnCol(float m, vec3 l){
    if(m < 10.5) return vec4(vec3(0.93, 0.84, 0.70) * (0.92 + 0.13 * vn(vec2(l.z * 3.5, l.x * 42. + l.y * 42.))), 0.25);
    if(m < 11.5) return vec4(vec3(0.34, 0.50, 0.92) * (0.95 + 0.08 * vn(l.xz * 60.)), 0.05);
    if(m < 12.5) return vec4(vec3(0.97, 0.96, 0.98) * (0.95 + 0.06 * vn(l.xz * 50.)), 0.05);
    if(m < 13.5){
        vec3 c = mix(vec3(0.97, 0.62, 0.71), vec3(0.99, 0.80, 0.84), smoothstep(0.42, 0.5, abs(fract(l.z * 4.5) - 0.5)));
        return vec4(c * (0.94 + 0.08 * vn(l.xz * 70.)), 0.04);
    }
    if(m < 14.5){
        float gr = gline(l.y - 0.02, 0.25, 0.006, 0.004);
        float knob = 1. - smoothstep(0.02, 0.026, length(vec2(l.z, fract((l.y - 0.02) / 0.25) * 0.25 - 0.125)));
        vec3 c = vec3(0.62, 0.86, 0.78) * (1. - 0.3 * gr);
        if(l.x > 0.28) c = mix(c, vec3(0.97, 0.90, 0.62), knob);
        return vec4(c, 0.35);
    }
    if(m < 15.5) return vec4(1.0, 0.88, 0.62, 0.);
    if(m < 16.5) return vec4(0.25, 0.22, 0.30, 0.5);
    if(m < 17.5) return vec4(0.85, 0.48, 0.36, 0.2);
    if(m < 18.5) return vec4(vec3(0.34, 0.68, 0.44) * (0.85 + 0.25 * step(0.5, fract(atan(l.z - .18, l.x - .05) * 1.6))), 0.15);
    if(m < 19.5){
        vec3 c = vec3(0.95, 0.88, 0.77) * (0.94 + 0.1 * vn(vec2(l.y * 4., l.z * 40.)));
        if(l.x < -0.2 && abs(l.z) < 0.34 && l.y > 0.08 && l.y < 1.94){
            float sh = fract(l.y / 0.46);
            c = vec3(0.55, 0.47, 0.42) * (0.6 + 0.4 * sh);
            if(sh > 0.08 && sh < 0.72){
                float b = floor(l.z / 0.055); float hh = h1(vec2(b, floor(l.y / 0.46)));
                if(sh < 0.45 + hh * 0.27){
                    c = 0.5 + 0.45 * cos(6.2831 * (hh + vec3(0., 0.33, 0.67)));
                    c = mix(c, vec3(0.95), 0.38);
                    c *= 0.82 + 0.18 * smoothstep(0., 0.012, abs(fract(l.z / 0.055) - 0.5) * 0.055 - 0.002);
                    c = mix(c, vec3(0.98), 0.5 * step(abs(sh - 0.3), 0.02));
                }
            }
        }
        return vec4(c, 0.15);
    }
    if(m < 20.5) return vec4(vec3(0.86, 0.67, 0.48) * (0.90 + 0.16 * vn(vec2(l.z * 3., l.x * 46.))), 0.45);
    if(m < 21.5) return vec4(0.95, 0.94, 0.96, 0.3);
    if(m < 22.5) return vec4(0.95, 0.49, 0.44, 0.3);
    if(m < 23.5) return vec4(mix(vec3(0.28, 0.52, 0.92), vec3(0.45, 0.80, 0.55), smoothstep(0.52, 0.56, vn(l.xy * 16. + l.z * 9.))), 0.7);
    if(m < 24.5) return vec4(0.98, 0.82, 0.35, 0.2);
    if(m < 25.5) return vec4(mix(vec3(0.99, 0.80, 0.30), vec3(0.93, 0.36, 0.36), 1. - smoothstep(0.03, 0.036, abs(l.y - .17))), 0.6);
    return vec4(0.96, 0.95, 0.97, 0.4);
}

// ---------------------------------------------------------------- shade
vec3 shade(Hit h, vec3 rd){
    if(h.id < 0) return vec3(0.);
    vec3 p = h.p, n = h.n; float t = h.t; int id = h.id;
    bool obj = (id == 5 || id == 6);
    float ndv = max(dot(n, -rd), 0.);
    float aa = t * 0.0012 / max(abs(dot(n, rd)), 0.15);
    vec3 pin = p - n * 0.02;
    vec3 cc = obj ? p : (floor(pin / CS) + 0.5) * CS;

    float gd = length(cc - S_GC);
    float gOn = step(0.001, S_GRIDR);
    float g = step(gd, S_GRIDR) * gOn;
    float gflash = exp(-pow((gd - S_GRIDR) / 0.35, 2.)) * gOn * (1. - smoothstep(9., 13., S_GRIDR));
    float zq = h.isFar ? floor(p.z) + 0.5 : cc.z;
    float gz = zq + (h1(floor(cc.xy / 0.5) + floor(zq)) - 0.5) * 2.5;
    float gr = step(gz, S_GREENZ);
    float wave = exp(-pow((gz - S_GREENZ) / 1.3, 2.));

    vec3 pl = p; pl.z -= S_FLOW;
    float lper = CS;
    vec3 nl = n;
    if(obj){ pl = h.loc; lper = 0.125; }
    if(id == 4) pl = vec3(p.xy, h.loc.z);
    float ld1 = lineD(pl, nl, lper);

    // ---- painted room
    vec3 alb = vec3(0.6); float emi = 0., gloss = 0.08;
    if(id == 0){
        float pi = floor(p.x / 0.24); float po = h1(vec2(pi, 3.)) * 2.;
        float tone = 0.93 + 0.11 * h1(vec2(pi, floor((p.z + po) / 1.3)));
        alb = vec3(0.94, 0.63, 0.54) * tone * (0.96 + 0.07 * vn(vec2(p.x * 46., p.z * 3.)));
        float jo = max(gline(p.x, 0.24, 0.0025, aa), gline(p.z + po, 1.3, 0.0025, aa));
        alb *= 1. - 0.16 * jo;
        gloss = 0.3;
        vec2 r = (p.xz - vec2(0., 1.95)) / vec2(0.78, 1.1); float rr = length(r);
        if(rr < 1.){
            vec3 rug = vec3(0.97, 0.93, 0.86);
            rug = mix(rug, vec3(0.56, 0.62, 0.93), smoothstep(0.80, 0.815, rr) * (1. - smoothstep(0.925, 0.94, rr)));
            rug = mix(rug, vec3(0.97, 0.66, 0.60), smoothstep(0.50, 0.51, rr) * (1. - smoothstep(0.54, 0.55, rr)));
            rug *= 0.93 + 0.1 * vn(p.xz * 90.);
            alb = mix(alb, rug, smoothstep(1.0, 0.985, rr)); gloss = 0.02;
        }
        if(h.isFar){ alb = vec3(0.90, 0.86, 0.84); gloss = 0.35; }
    } else if(id == 1 || id == 2 || id == 4){
        alb = vec3(0.61, 0.57, 0.87) * mix(1.04, 0.93, p.y / HC) * (0.975 + 0.05 * vn(vec2(p.y * 3., (p.z + p.x) * 3.)));
        if(p.y < 0.09){ alb = vec3(0.95, 0.94, 0.97) * (0.92 + 0.08 * smoothstep(0.075, 0.09, p.y) + 0.0); gloss = 0.3; }
        if(h.isFar) alb = vec3(0.93, 0.93, 0.97);
        else if(id == 1 && n.x > 0.5){
            vec2 u = vec2(p.z, p.y);
            float sh1 = rectM(u - vec2(0.03, -0.03), vec2(2.25, 1.75), vec2(0.29, 0.37), 0.05);
            float sh2 = rectM(u - vec2(0.03, -0.03), vec2(2.98, 1.92), vec2(0.20, 0.20), 0.05) + rectM(u - vec2(0.03, -0.03), vec2(2.98, 1.42), vec2(0.20, 0.15), 0.05);
            alb *= 1. - 0.22 * clamp(sh1 + sh2, 0., 1.);
            alb = mix(alb, vec3(0.98, 0.84, 0.36), rectM(u, vec2(2.25, 1.75), vec2(0.28, 0.36), aa));
            alb = mix(alb, vec3(0.97, 0.95, 0.90), rectM(u, vec2(2.25, 1.75), vec2(0.24, 0.32), aa));
            alb = mix(alb, vec3(0.95, 0.50, 0.45), 1. - smoothstep(0.15, 0.15 + aa, length(u - vec2(2.25, 1.78))));
            alb = mix(alb, vec3(0.62, 0.86, 0.78), rectM(u, vec2(2.98, 1.92), vec2(0.19, 0.19), aa));
            alb = mix(alb, vec3(0.97, 0.95, 0.90), 1. - smoothstep(0.0, aa, abs(length(u - vec2(2.98, 1.90)) - 0.09) - 0.012));
            alb = mix(alb, vec3(0.36, 0.52, 0.92), rectM(u, vec2(2.98, 1.42), vec2(0.19, 0.14), aa));
            alb = mix(alb, vec3(0.99, 0.86, 0.45), 1. - smoothstep(0.05, 0.05 + aa, length(u - vec2(3.05, 1.46))));
            float gx = (u.x - 0.45) / 0.26; float gi = floor(gx); float gf = fract(gx) - 0.5;
            float top = 2.42 - 0.06 * sin((u.x - 0.45) / 1.56 * 3.1416);
            if(gi >= 0. && gi < 6.){
                float dy = top - u.y;
                if(dy > 0. && dy < 0.22 && abs(gf) < 0.42 * (1. - dy / 0.22)) alb = 0.55 + 0.42 * cos(6.2831 * (gi * 0.21 + vec3(0., 0.33, 0.67)));
            }
            if(u.x > 0.42 && u.x < 2.04) alb = mix(alb, vec3(0.97, 0.95, 0.9), core(abs(u.y - top - 0.004), 0.004, aa));
        } else if(id == 2 && n.x < -0.5){
            vec2 u = vec2(p.z, p.y);
            float md = length(u - vec2(3.05, 1.62));
            alb *= 1. - 0.22 * (1. - smoothstep(0.34, 0.42, length(u - vec2(3.02, 1.59))));
            alb = mix(alb, vec3(0.95, 0.80, 0.45), 1. - smoothstep(0.36, 0.36 + aa, md));
            vec3 mir = mix(vec3(0.72, 0.84, 0.98), vec3(0.96, 0.98, 1.0), smoothstep(-0.35, 0.35, (u.y - 1.62) + (u.x - 3.05) * 0.6));
            mir += 0.10 * smoothstep(0.42, 0.5, abs(fract((u.x + u.y) * 2.2) - 0.5)) * step(md, 0.3);
            alb = mix(alb, mir, 1. - smoothstep(0.32, 0.32 + aa, md));
            alb *= 1. - 0.2 * rectM(u, vec2(1.26, 2.24), vec2(0.5, 0.03), 0.04);
            alb = mix(alb, vec3(0.86, 0.68, 0.50), rectM(u, vec2(1.25, 2.28), vec2(0.5, 0.02), aa));
        } else if(id == 4 && n.z > 0.5){
            vec2 w = vec2(abs(abs(p.x) - 1.0), p.y);
            float fr = rectM(w, vec2(0., 1.625), vec2(0.57, 0.695), aa) * (1. - rectM(w, vec2(0., 1.625), vec2(0.5, 0.625), aa));
            alb *= 1. - 0.2 * rectM(w - vec2(0.02, -0.03), vec2(0., 1.625), vec2(0.585, 0.71), 0.05) * (1. - fr);
            alb = mix(alb, vec3(0.97, 0.96, 0.98), fr);
        } else if(id == 4){
            alb = vec3(0.95, 0.94, 0.97);
        }
    } else if(id == 3){
        alb = vec3(0.93, 0.91, 0.97);
    } else if(id == 5){
        vec4 fc = furnCol(h.m, h.loc); alb = fc.rgb; gloss = fc.a;
        if(h.m > 14.5 && h.m < 15.5) emi = 0.7;
    } else if(id == 8){
        alb = vec3(1.0, 0.98, 0.94); emi = 0.6;
    }
    float rib = 0., ribD = 1e3;
    if(h.isFar || (p.z < -0.3 && id != 4 && !obj)){ ribD = abs(fract(pl.z / 3.0 + 0.5) - 0.5) * 3.0; rib = core(ribD, 0.07, aa); }
    float bar = 0., barG = 0.;
    if(id == 3 && p.z < -0.5){
        vec2 bq = abs(vec2(p.x, (fract(pl.z / 3.0) - 0.5) * 3.0)) - vec2(0.45, 0.66);
        float bd = length(max(bq, 0.)) + min(max(bq.x, bq.y), 0.);
        bar = 1. - smoothstep(0., 0.02, bd); barG = exp(-max(bd, 0.) / 0.22);
    }

    vec3 SUN = normalize(vec3(0.34, 0.60, -0.72));
    float lit;
    float frontGone = smoothstep(1., 5., S_BREAK);
    if(p.z > 0.){
        vec3 q = p + SUN * (p.z / -SUN.z);
        float soft = 0.02 + 0.012 * length(q - p);
        float ax = abs(abs(q.x) - 1.0);
        float wx = smoothstep(0.5, 0.5 - soft * 2., ax) * smoothstep(0.014, 0.014 + soft, ax);
        float wy = smoothstep(1.0, 1.0 + soft * 2., q.y) * smoothstep(2.25, 2.25 - soft * 2., q.y) * smoothstep(0.014, 0.014 + soft, abs(q.y - 1.625));
        lit = mix(wx * wy, 0.3, frontGone);
    } else {
        float band = fract((p.z - (p.x + HW) * 0.7 - p.y * 0.4) / 3.0);
        lit = smoothstep(0.30, 0.37, band) * smoothstep(0.87, 0.80, band) * ((id == 0 || id == 2) ? 1. : 0.25);
    }
    float ndl = max(dot(n, SUN), 0.);
    bool nearRoom = !h.isFar && p.z > -0.3;
    float ao = 1.;
    if(nearRoom && gr < 0.5) ao = roomAO(p, n);

    vec3 col;
    bool needPaint = (g < 0.5) || gflash > 0.01;
    vec3 colP = vec3(0.);
    if(needPaint && gr < 0.5){
        float sh = 1.;
        if(lit * ndl > 0.01 && FURN_ON && !h.isFar) sh = sshadow(p + n * 0.02, SUN);
        vec3 amb = mix(vec3(0.44, 0.42, 0.60), vec3(0.72, 0.72, 0.90), 0.5 + 0.5 * n.y);
        vec3 wfill = vec3(0.);
        if(nearRoom){
            for(int i = 0; i < 2; i++){
                vec3 L = vec3(i == 0 ? -1.0 : 1.0, 1.62, -0.05) - p; float d2 = dot(L, L); L /= sqrt(d2);
                wfill += vec3(0.80, 0.88, 1.0) * (0.25 + 0.75 * max(dot(n, L), 0.)) * 0.75 / (1. + d2 * 0.45) * clamp(-L.z * 3. + 0.15, 0., 1.);
            }
            wfill *= 1. - frontGone * 0.6;
        }
        vec3 bL = vec3(-0.35, 0.0, 1.9) - p; float bd2 = dot(bL, bL);
        vec3 bounce = vec3(1.0, 0.74, 0.58) * 0.42 / (1. + bd2 * 0.8) * (0.35 + 0.65 * max(dot(n, bL / sqrt(bd2)), 0.)) * (1. - frontGone) * (nearRoom ? 1. : 0.);
        vec3 lp = vec3(-1.63, 1.02 + S_LIFT * 0.22, 3.05); vec3 ldv = lp - p; float ld = length(ldv);
        vec3 lamp = vec3(1.0, 0.68, 0.38) * 0.95 / (1. + ld * ld * 2.6) * (0.3 + 0.7 * max(dot(n, ldv / ld), 0.)) * (1. - frontGone);
        vec3 sunc = vec3(1.75, 1.45, 1.05);
        vec3 hv = normalize(SUN - rd);
        float spec = pow(max(dot(n, hv), 0.), 60.) * lit * sh * gloss * 1.6;
        float fres = pow(1. - ndv, 4.) * (0.05 + gloss * 0.25);
        colP = alb * ((amb + wfill + bounce) * ao + sunc * lit * ndl * sh + lamp * (0.5 + 0.5 * ao)) + alb * emi;
        colP += vec3(1.0, 0.95, 0.85) * spec + vec3(0.80, 0.86, 1.0) * fres * ao;
        colP *= 1. - 0.12 * rib;
        colP = mix(colP, vec3(1.25, 1.2, 1.08), bar);
        colP += vec3(1.0, 0.95, 0.85) * barG * 0.12 * (1. - bar);
        colP = mix(colP, vec3(1.0, 0.97, 0.92), 1. - exp(-max(-p.z, 0.) * 0.045));
    }
    // ---- grey block room
    {
        vec3 albG = mix(vec3(0.72, 0.75, 0.82), alb, 0.30);
        vec3 K = normalize(vec3(0.35, 0.7, 0.6));
        vec3 hemi = mix(vec3(0.36, 0.38, 0.46), vec3(0.62, 0.64, 0.70), 0.5 + 0.5 * n.y);
        vec3 colG = albG * (hemi * (0.35 + 0.65 * ao) + vec3(0.42) * max(dot(n, K), 0.) + vec3(0.62, 0.56, 0.46) * lit * ndl + 0.16 * ndv);
        colG *= 1. - 0.20 * (1. - smoothstep(0.0, 0.04, ld1));
        colG += vec3(0.10) * pow(1. - ndv, 3.);
        float gl = core(ld1, 0.0045, aa);
        colG = mix(colG, vec3(1.0), gl * 0.92);
        colG += vec3(0.9, 0.95, 1.0) * exp(-ld1 / 0.02) * 0.07;
        colG *= 1. - 0.10 * rib;
        colG = mix(colG, vec3(1.15), bar);
        colG = mix(colG, vec3(0.80, 0.83, 0.90), 1. - exp(-max(-p.z, 0.) * 0.03));
        col = mix(colP, colG, g);
        col += vec3(1.0) * gflash * (0.22 + 0.78 * gl);
    }

    // ---- green line space
    if(gr > 0.5 || wave > 0.01){
        vec3 G = vec3(0.08, 1.0, 0.50);
        vec3 hue = 0.55 + 0.45 * cos(6.2831 * (p.z * 0.06 + S_TIME * 0.12 + vec3(0.33, 0.0, 0.62)));
        G = mix(mix(G, hue, 0.55), G, S_CALM);
        vec3 Gc = mix(G, vec3(0.85, 1.0, 0.92), 0.45);
        float fade = exp(-t * 0.042);
        float ld2 = obj ? 1e3 : lineD(pl, nl, 1.0);
        float c1 = core(ld1, 0.0032, aa), c2 = core(ld2, 0.009, aa);
        float halo = exp(-ld1 / 0.018) * 0.10 + exp(-ld2 / 0.045) * 0.30;
        float lines = c1 * 0.55 + c2;
        float side = 0.;
        if(id == 0) side = 1. - n.y; else if(id == 1) side = 1. - n.x; else if(id == 2) side = 1. + n.x;
        vec3 fill = mix(vec3(0.0, 0.030, 0.026), vec3(0.0, 0.085, 0.060), ndv * ndv) * (1. + 1.4 * side);
        fill += vec3(0.0, 0.10, 0.08) * pow(1. - ndv, 3.) * 0.6;
        if(id == 0) fill *= exp(min(p.y, 0.) * 1.1);
        // slow light travelling down the corridor
        float scan = exp(-pow((fract((pl.z + S_TIME * 2.2) / 14.) - 0.5) * 14. / 0.9, 2.));
        vec3 colN = fill * fade + (Gc * min(lines, 1.2) + G * halo) * fade * (1.05 + 0.5 * scan);
        if(id == 0 && n.y > 0.5) colN += vec3(0.25, 1.0, 0.70) * 0.05 * exp(-abs(p.x) * 1.3) * (0.55 + 0.45 * cos((fract(pl.z / 3.0) - 0.5) * 6.2831)) * fade * step(p.z, 0.5);
        colN += (Gc * rib + G * exp(-ribD / 0.12) * 0.35) * fade * 1.05;
        colN += vec3(0.75, 1.0, 0.88) * (bar * 1.7 + barG * 0.22 * (1. - bar)) * fade;
        if(id == 8) colN = G * (0.35 + 0.5 * exp(-length(p.xy - vec2(0., 1.5)) * 0.9)) * fade;
        if(id == 6){
            float kk = h.m - 30.; vec3 nq = n;
            nq.xz = rot(S_TIME * 0.25 + kk) * nq.xz; nq.xy = rot(S_TIME * 0.19 + kk * 2.) * nq.xy;
            vec3 qs = floor(h.loc / 0.1);
            float ph = fract((qs.y * 0.1 + qs.x * 0.05) * 1.2 + S_TIME * 0.07 + kk * 0.37);
            vec3 pal = 0.56 + 0.40 * cos(6.2831 * (kk * 0.23 + 0.05 + vec3(0.0, 0.33, 0.67)));
            vec3 Lk = normalize(vec3(0.3, 0.8, 0.5));
            float lam = 0.35 + 0.65 * max(dot(n, Lk), 0.);
            float spc = pow(max(dot(n, normalize(Lk - rd)), 0.), 40.);
            float rim = pow(1. - ndv, 3.);
            float lo = lineD(h.loc, nq, 0.1);
            float lc = core(lo, 0.0035, aa / max(S_FLOAT, 0.05));
            if(ph < 0.333) colN = pal * lam + vec3(1.0) * spc * 0.5 + mix(pal, vec3(1.), 0.6) * rim * 0.45;
            else if(ph < 0.666) colN = mix(vec3(0.66, 0.69, 0.75) * lam * (1. - 0.2 * (1. - smoothstep(0., 0.02, lo))), vec3(1.), lc * 0.9) + vec3(0.2) * rim;
            else colN = vec3(0.0, 0.035, 0.03) + mix(G, pal, 0.55) * (lc * 1.2 + exp(-lo / 0.012) * 0.25) + mix(G, pal, 0.5) * rim * 0.35;
        }
        col = mix(col, colN, gr);
        col += vec3(0.65, 1.0, 0.82) * wave * (0.10 + 0.9 * max(min(lines, 1.), core(ld1, 0.0045, aa))) * (1. - S_CALM * 0.6) * step(-39., S_GREENZ);
    }

    // ---- touch light rings and lit blocks
    float ring = 0., press = 0.;
    for(int i = 0; i < 8; i++){
        vec4 T = uTouch[i]; float age = S_TIME - T.w;
        float r = length(p - T.xyz);
        float rf = (r - age * 1.7);
        ring += (exp(-pow(rf / 0.05, 2.)) + 0.25 * exp(-pow(rf / 0.2, 2.))) * smoothstep(0., 0.1, age) * (1. - smoothstep(1.4, 2.4, age));
        if(id == 1 || id == 2){
            vec2 tc = (floor(T.yz / CS) + 0.5) * CS;
            if(abs(cc.y - tc.x) < 0.01 && abs(cc.z - tc.y) < 0.01 && abs(abs(T.x) - HW) < 0.06 && sign(T.x) == sign(p.x))
                press += smoothstep(0., 0.2, age) * (1. - smoothstep(1.5, 15., age));
        }
    }
    vec3 ringC = mix(vec3(1.0), vec3(0.55, 1.0, 0.78), gr);
    col += ringC * ring * 0.85 + vec3(0.25, 1.0, 0.6) * press * (0.35 + 0.45 * exp(-ld1 / 0.03)) * gr;

    // ---- touch sign on the front wall
    if(S_SIGN > 0.001 && id == 4 && n.z > 0.5){
        vec2 u = (p.xy - vec2(0., 1.24)) / 1.7;
        float hd = handSDF(u);
        float fillH = 1. - smoothstep(0., 0.003, hd);
        float pulse = 0.72 + 0.28 * sin(S_TIME * 2.2);
        float halo = exp(-max(hd, 0.) / 0.03) * 0.30 + exp(-max(hd, 0.) / 0.09) * 0.12 * pulse;
        float rp = fract(S_TIME * 0.35);
        float rpl = exp(-pow((length(u - vec2(0., 0.02)) - rp * 0.26) / 0.008, 2.)) * (1. - rp) * 0.6;
        vec2 au = abs(u);
        float br = 0.;
        if(au.x < 0.176 && au.y < 0.176 && (au.x > 0.171 || au.y > 0.171) && au.x > 0.115 && au.y > 0.115) br = 1.;
        vec2 tuv = vec2((u.x + 0.2) / 0.4, (u.y + 0.285) / 0.066);
        float tx = 0.;
        if(tuv.x > 0. && tuv.x < 1. && tuv.y > 0. && tuv.y < 1.) tx = texture(sTD2DInputs[0], tuv).r;
        col *= 1. - 0.25 * exp(-max(hd - 0.004, 0.) / 0.012) * (1. - fillH) * S_SIGN;
        col = mix(col, vec3(1.0), clamp((fillH * 0.97 + br + tx) * (0.85 + 0.15 * pulse) + halo + rpl, 0., 1.) * S_SIGN);
    }
    // ---- arrow button on the right wall
    if(S_ARROW > 0.001 && id == 2 && n.x < -0.5){
        vec2 u = vec2(p.z - 2.6, p.y - 1.3);
        float rr = length(u);
        float sgn = core(abs(rr - 0.2), 0.006, aa) + exp(-abs(rr - 0.2) / 0.03) * 0.25;
        float tri = (u.x > -0.115 && u.x < -0.01 && abs(u.y) < (u.x + 0.115) * 0.9) ? 1. : 0.;
        float stem = rectM(u, vec2(0.05, 0.), vec2(0.06, 0.034), aa);
        float blink = 0.62 + 0.38 * sin(S_TIME * 3.4);
        col *= 1. - 0.7 * smoothstep(0.24, 0.19, rr) * S_ARROW;
        col += vec3(0.85, 1.0, 0.35) * (sgn + max(tri, stem)) * blink * S_ARROW;
        col += vec3(0.3, 0.6, 0.2) * exp(-rr / 0.14) * 0.22 * S_ARROW;
    }
    return col * S_GAIN;
}

