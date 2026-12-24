// Flat Depth - one world, ray traced from the tracked eye through every pixel of the real surface.
// uFaceV.x : 0 front wall, 1 left wall, 2 right wall, 3 floor, 4 visitor eye view, 5 observer view,
//            7 light bake (sun shadow + AO of the still room's floor and walls, cooked once; input 1 of the others)
uniform vec4 uFaceV;
uniform float uS[32];
uniform vec4 uTouch[8];
uniform float uV[48];   // 3D drawing view only: sensors, visitor body, lidar hits (see drive)
out vec4 fragColor;

const float HW = 1.95;     // half width of the booth (front wall 3.9 m)
const float HP = 2.75;     // projected height on the walls
const float HC = 3.0;      // virtual ceiling
const float DD = 4.0;      // depth of the booth (side walls 4.0 m)
const float CS = 0.25;     // block size
const float ZEND = -36.0;  // end of the corridor behind the front wall
const float ZNEAR = -3.0;  // blocks live in front of this, behind it the corridor is a plain box
const float TH = 0.75;    // within this distance of a displaced wall the blocks are stepped one by one
const float THF = 0.45;   // same for the floor (raised at most 0.4 m when the terrain flips)

// uS is written by the drive DAT every frame:
//  0 time  1 grid radius  2 break clock  3 green front z  4 terrain  5 terrain flip  6 flow offset  7 floaters
//  8 hand sign  9 furniture lift  10-11 foot x z  12-14 grid centre  15 arrow  16 calm  17 brightness
//  18-20 eye  21-23 3D view camera  24-26 eye view target  27-29 3D view target  30 live touches  31 touched faces
#define S_TIME   uS[0]
#define S_GRIDR  uS[1]
#define S_BREAK  uS[2]
#define S_GREENZ uS[3]
#define S_PIT    uS[4]
#define S_INV    uS[5]
#define S_FLOW   uS[6]
#define S_FLOAT  uS[7]
#define S_SIGN   uS[8]
#define S_LIFT   uS[9]
#define S_FOOT   vec2(uS[10], uS[11])
#define S_GC     vec3(uS[12], uS[13], uS[14])
#define S_ARROW  uS[15]
#define S_CALM   uS[16]
#define S_GAIN   uS[17]
#define S_NT     uS[30]
#define S_FLAGS  uS[31]
#define FURN_ON  (S_BREAK < 8.5)
#define FLOAT_ON (S_FLOAT > 0.01)
#define FRONT_ON (S_BREAK < 7.3)

float h1(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
mat2 rot(float a){ float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
float sdBox(vec3 p, vec3 b){ vec3 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, max(q.y, q.z)), 0.); }
float sdRBox(vec3 p, vec3 b, float r){ return sdBox(p, b - r) - r; }
float sdCap(vec3 p, float h, float r){ p.y -= clamp(p.y, 0., h); return length(p) - r; }
float sdCylY(vec3 p, float h, float r){ vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h); return min(max(d.x, d.y), 0.) + length(max(d, 0.)); }
float sdTorus(vec3 p, vec2 t){ vec2 q = vec2(length(p.xz) - t.x, p.y); return length(q) - t.y; }
float sdOct(vec3 p, float s){ p = abs(p); return (p.x + p.y + p.z - s) * 0.57735; }
float sdCone(vec3 p, float h, float r1, float r2){
    vec2 q = vec2(length(p.xz), p.y), k1 = vec2(r2, h), k2 = vec2(r2 - r1, 2. * h);
    vec2 ca = vec2(q.x - min(q.x, q.y < 0. ? r1 : r2), abs(q.y) - h), cb = q - k1 + k2 * clamp(dot(k1 - q, k2) / dot(k2, k2), 0., 1.);
    float sg = (cb.x < 0. && ca.y < 0.) ? -1. : 1.;
    return sg * sqrt(min(dot(ca, ca), dot(cb, cb)));
}
vec2 U(vec2 a, vec2 b){ return a.x < b.x ? a : b; }

// ---------------------------------------------------------------- furniture
// where a piece of furniture sits right now (xyz) and its scale (w)
vec4 itemOS(vec3 c, float k){
    if(S_BREAK <= 0. && S_LIFT <= 0.) return vec4(c, 1.);
    float tb = S_BREAK - 0.2 - k * 1.4;
    vec3 o = c + vec3(0., S_LIFT * (0.22 + 0.07 * sin(S_TIME * 1.1 + k * 9.)), 0.);
    float e = clamp(tb / 5.5, 0., 1.); e = e * e * (3. - 2. * e); e *= e;
    return vec4(mix(o, vec3(0., 1.5, -33.), e), mix(1., 0.3, e));
}
vec3 itemT(vec3 p, vec3 c, float k, out float sc){
    if(S_BREAK <= 0. && S_LIFT <= 0.){ sc = 1.; return p - c; }
    float tb = S_BREAK - 0.2 - k * 1.4;
    vec4 os = itemOS(c, k);
    vec3 o = os.xyz;
    sc = os.w;
    vec3 q = (p - o) / sc;
    float a = max(tb, 0.) * 0.5 * (k * 2. - 1.) + S_LIFT * 0.06 * sin(S_TIME * 0.7 + k * 5.);
    q.xz = rot(a) * q.xz;
    return q;
}

int gSteps = 0, gFurn = 0, gFloat = 0;   // cost counters for the heat map (uFaceV.y = 1)
int gFM = 63, gLM = 31;                  // which furniture pieces / floating shapes the current ray can meet

// furniture pieces: centre, the point of the bounding sphere in the piece's own space, its radius
const vec3 FC[6] = vec3[6](vec3(-1.45, 0., 1.3), vec3(-1.63, 0., 3.2), vec3(1.68, 0., .5), vec3(1.56, 0., 2.0), vec3(.6, 0., 1.25), vec3(-.3, 0., 2.55));
const float FK[6] = float[6](0.15, 0.55, 0.0, 0.35, 0.8, 0.95);
const vec4 FB[6] = vec4[6](vec4(0., .4, 0., 1.27), vec4(0., .58, 0., .80), vec4(0., 1., 0., 1.12), vec4(0., .5, 0., 1.2), vec4(0., .17, 0., .19), vec4(0., .11, 0., .2));
// tight boxes around each piece while the furniture stands still (the room), in the piece's own space
const vec3 FBN[6] = vec3[6](vec3(-.50, 0., -1.06), vec3(-.33, 0., -.39), vec3(-.28, 0., -.41), vec3(-.77, 0., -.66), vec3(-.20, 0., -.20), vec3(-.16, 0., -.16));
const vec3 FBX[6] = vec3[6](vec3(.50, .88, 1.02), vec3(.33, 1.18, .39), vec3(.28, 2.03, .41), vec3(.39, 1.04, .66), vec3(.20, .37, .20), vec3(.16, .26, .16));
vec2 rayBox(vec3 ro, vec3 ird, vec3 bmin, vec3 bmax){
    vec3 t0 = (bmin - ro) * ird, t1 = (bmax - ro) * ird;
    vec3 tn = min(t0, t1), tf = max(t0, t1);
    return vec2(max(max(tn.x, tn.y), tn.z), min(min(tf.x, tf.y), tf.z));
}
bool raySph(vec3 ro, vec3 rd, vec3 c, float r){
    vec3 oc = ro - c; float b = dot(oc, rd), cc = dot(oc, oc) - r * r;
    return cc < 0. || (b < 0. && b * b - cc > 0.);
}

vec2 furn(vec3 p, out vec3 loc){
    gFurn++;
    vec2 r = vec2(1e3, 0.); float sc; vec3 q; vec2 d; float bd;
    loc = p;
    // bed, left wall
    if((gFM & 1) != 0){
    q = itemT(p, vec3(-1.45, 0., 1.3), 0.15, sc);
    bd = length(q - vec3(0., .4, 0.)) - 1.25;
    if(bd > 0.5) d = vec2(bd, 10.);
    else {
        d = vec2(sdRBox(q - vec3(0., .19, 0.), vec3(.47, .08, 1.0), .015), 10.);
        d = U(d, vec2(sdBox(vec3(abs(q.x) - .43, q.y - .06, abs(q.z) - .96), vec3(.03, .06, .03)), 10.));
        d = U(d, vec2(sdRBox(q - vec3(0., .36, .02), vec3(.44, .09, .95), .06), 11.));
        d = U(d, vec2(sdRBox(q - vec3(0., .49, -.68), vec3(.30, .055, .19), .05), 12.));
        d = U(d, vec2(sdRBox(q - vec3(0., .455, .42), vec3(.46, .035, .5), .03), 13.));
        d = U(d, vec2(sdRBox(q - vec3(0., .42, -1.0), vec3(.47, .42, .035), .02), 10.));
    }
    d.x *= sc; if(d.x < r.x){ r = d; loc = q; }
    }
    // drawer with lamp and cactus, left wall near the entrance
    if((gFM & 2) != 0){
    q = itemT(p, vec3(-1.63, 0., 3.2), 0.55, sc);
    bd = length(q - vec3(0., .58, 0.)) - 0.78;
    if(bd > 0.5) d = vec2(bd, 14.);
    else {
        d = vec2(sdRBox(q - vec3(0., .38, 0.), vec3(.30, .38, .36), .02), 14.);
        d = U(d, vec2(sdCylY(q - vec3(0., .772, -.15), .012, .075), 16.));
        d = U(d, vec2(sdCap(q - vec3(0., .76, -.15), .2, .012), 16.));
        d = U(d, vec2(sdCone(q - vec3(0., 1.03, -.15), .1, .15, .095), 15.));
        d = U(d, vec2(sdCylY(q - vec3(.05, .82, .18), .06, .08), 17.));
        d = U(d, vec2(sdCap(q - vec3(.05, .88, .18), .22, .06), 18.));
        d = U(d, vec2(length(q - vec3(.05, 1.0, .26)) - .05, 18.));
    }
    d.x *= sc; if(d.x < r.x){ r = d; loc = q; }
    }
    // bookcase, right front corner
    if((gFM & 4) != 0){
    q = itemT(p, vec3(1.68, 0., .5), 0.0, sc);
    d = vec2(sdRBox(q - vec3(0., 1.0, 0.), vec3(.25, 1.0, .38), .02), 19.);
    { float by = q.y - .06; float row = clamp(floor(by / .46), 0., 3.);
      d.x = max(d.x, -sdBox(vec3(q.x + .25, by - row * .46 - .22, q.z), vec3(.06, .19, .33))); }
    d.x *= sc; if(d.x < r.x){ r = d; loc = q; }
    }
    // desk and chair, right wall
    if((gFM & 8) != 0){
    q = itemT(p, vec3(1.56, 0., 2.0), 0.35, sc);
    bd = length(q - vec3(-.18, .5, 0.)) - 1.0;
    if(bd > 0.5) d = vec2(bd, 20.);
    else {
        d = vec2(sdRBox(q - vec3(0., .74, 0.), vec3(.36, .025, .62), .01), 20.);
        vec3 qs = q; qs.z = abs(qs.z);
        d = U(d, vec2(sdBox(qs - vec3(0., .36, .58), vec3(.34, .36, .02)), 21.));
        d = U(d, vec2(sdRBox(q - vec3(-.52, .45, .05), vec3(.20, .035, .20), .025), 22.));
        vec3 qc = q - vec3(-.52, .21, .05); qc.xz = abs(qc.xz) - .17;
        d = U(d, vec2(sdBox(qc, vec3(.018, .21, .018)), 27.));
        d = U(d, vec2(sdRBox(vec3(q.x + .71, q.y - .70, abs(q.z - .05) - .17), vec3(.018, .27, .018), .008), 27.));
        d = U(d, vec2(sdRBox(q - vec3(-.70, .80, .05), vec3(.02, .13, .17), .02), 22.));
        d = U(d, vec2(length(q - vec3(.08, .89, -.3)) - .12, 23.));
        d = U(d, vec2(sdRBox(q - vec3(0., .795, .3), vec3(.14, .03, .10), .01), 24.));
    }
    d.x *= sc; if(d.x < r.x){ r = d; loc = q; }
    }
    // ball and dice on the floor
    if((gFM & 16) != 0){
    q = itemT(p, vec3(.6, 0., 1.25), 0.8, sc);
    d = vec2(length(q - vec3(0., .17, 0.)) - .17, 25.);
    d.x *= sc; if(d.x < r.x){ r = d; loc = q; }
    }
    if((gFM & 32) != 0){
    q = itemT(p, vec3(-.3, 0., 2.55), 0.95, sc);
    d = vec2(sdRBox(q - vec3(0., .11, 0.), vec3(.11), .025), 26.);
    d.x *= sc; if(d.x < r.x){ r = d; loc = q; }
    }
    return r;
}

// ---------------------------------------------------------------- floating shapes
// where floating shape k is (xyz) and its scale (w)
vec4 floatCS(float k){
    float T = S_TIME;
    vec3 c = vec3(sin(T * 0.10 + k * 2.1) * 2.3, 1.55 + sin(T * 0.16 + k * 1.3) * 0.6, 0.2 + sin(T * 0.083 + k * 3.7) * 3.0);
    c.y = min(c.y, 2.05);
    vec3 dv = c - vec3(uS[18], uS[19], uS[20]); float dl = max(length(dv), 1e-3); c += dv / dl * max(0., 1.6 - dl);
    // shapes shrink as they come near the eye, so nothing large ever fills the view
    return vec4(c, max(S_FLOAT, 1e-3) * 1.2 * mix(0.55, 1.0, smoothstep(1.6, 3.0, dl)));
}
vec2 floaters(vec3 p, out vec3 loc){
    gFloat++;
    vec2 r = vec2(1e3, 0.); float T = S_TIME; float s = max(S_FLOAT, 1e-3);
    loc = p;
    for(int i = 0; i < 5; i++){
        if((gLM & (1 << i)) == 0) continue;
        float k = float(i);
        vec4 cs = floatCS(k); vec3 c = cs.xyz;
        vec3 q = p - c;
        float sk = cs.w;
        if(length(q) > 0.8 * sk + 0.1){ r = U(r, vec2(length(q) - 0.55 * sk, 100. * (k + 1.))); continue; }
        // slow turn with a gentle tilt, so each thing stays recognisable
        q.xz = rot(T * 0.25 + k) * q.xz; q.xy = rot(0.3 * sin(T * 0.19 + k * 2.)) * q.xy;
        q /= sk;
        // the room's own things come back floating: globe, dice, lamp, cactus, chair
        // material = furniture colour id (furnCol), packed as 100 * (k + 1) + material
        vec2 d;
        if(i == 0){
            d = vec2(length(q - vec3(0., .06, 0.)) - .25, 23.);
            d = U(d, vec2(sdTorus((q - vec3(0., .06, 0.)).yxz, vec2(.30, .012)), 24.));
            d = U(d, vec2(sdCylY(q - vec3(0., -.33, 0.), .025, .12), 16.));
            d = U(d, vec2(sdCap(q - vec3(0., -.33, 0.), .12, .018), 16.));
        } else if(i == 1){
            d = vec2(sdRBox(q, vec3(.22), .05), 26.);
        } else if(i == 2){
            d = vec2(sdCylY(q - vec3(0., -.36, 0.), .025, .11), 16.);
            d = U(d, vec2(sdCap(q - vec3(0., -.36, 0.), .42, .018), 16.));
            d = U(d, vec2(length(q - vec3(0., .18, 0.)) - .19, 15.));
        } else if(i == 3){
            d = vec2(sdCylY(q - vec3(0., -.25, 0.), .13, .15), 17.);
            d = U(d, vec2(sdCap(q - vec3(0., -.14, 0.), .40, .095), 18.));
            d = U(d, vec2(sdCap((q - vec3(.09, .02, 0.)).yxz, .10, .045), 18.));
            d = U(d, vec2(sdCap(q - vec3(.19, .02, 0.), .14, .045), 18.));
        } else {
            vec3 qc = q * 1.15 + vec3(0., .04, 0.);
            d = vec2(sdRBox(qc, vec3(.21, .025, .21), .02), 22.);
            d = U(d, vec2(sdRBox(qc - vec3(-.20, .27, 0.), vec3(.02, .26, .21), .015), 22.));
            d = U(d, vec2(sdCylY(qc - vec3(0., -.21, 0.), .21, .03), 16.));
            d = U(d, vec2(sdCylY(qc - vec3(0., -.41, 0.), .015, .17), 16.));
            d.x /= 1.15;
        }
        d.x *= sk;
        if(d.x < r.x){ r = vec2(d.x, 100. * (k + 1.) + d.y); loc = q; }
    }
    return r;
}

float objD(vec3 p){
    vec3 l; float d = 1e3;
    if(FURN_ON) d = furn(p, l).x;
    if(FLOAT_ON) d = min(d, floaters(p, l).x);
    return d;
}

// ---------------------------------------------------------------- block heights
float ripple(float r, float age, float amp){
    float env = smoothstep(0., 0.3, age) * (1. - smoothstep(2.5, 5.0, age));
    float fr = smoothstep(0.0, 0.5, age * 2.2 - r);
    float w = sin(r * 7.0 - age * 6.0) * exp(-r * 0.55) * env * fr;
    return floor(w * amp * 0.16 / 0.0625 + 0.5) * 0.0625;
}

// depth of the floor below y = 0 (positive = sunk)
float hFloor(vec2 c){
    if(S_PIT < 0.001 || c.y < ZNEAR + 0.3) return 0.;
    float r = length(c - S_FOOT);
    float up = ceil(max(r - 0.8, 0.) / 0.5) * 0.25;
    float dn = ceil(max(4.4 - r, 0.) / 0.5) * 0.25;
    float dep = min(min(up, dn), 1.0);
    return dep * S_PIT * mix(1., -0.4, S_INV);
}

// depth of a side wall behind its plane (positive = pushed in, negative = popped out). c = (y, z)
float hWall(vec2 c, float side){
    float h = 0.;
    if(S_NT < 0.5) return 0.;
    for(int i = 0; i < 8; i++){
        vec4 T = uTouch[i];
        if(side * T.x < HW - 0.06) continue;
        float age = S_TIME - T.w;
        h -= ripple(length(c - T.yz), age, 1.0);
        vec2 tc = (floor(T.yz / CS) + 0.5) * CS;
        if(abs(c.x - tc.x) < 0.01 && abs(c.y - tc.y) < 0.01){
            float e = smoothstep(0., 0.35, age) * (1. - smoothstep(14., 16., age));
            h += e * (h1(tc + T.w) > 0.5 ? 0.375 : -0.375);
        }
    }
    return h;
}

// front wall block of cell centre cc = (x, y): (z shift, scale, exists)
vec3 frontSt(vec2 cc){
    if(cc.y < 0. || cc.y > HC) return vec3(0., 1., 0.);
    if(abs(abs(cc.x) - 1.0) < 0.5 && cc.y > 1.0 && cc.y < 2.25) return vec3(0., 1., 0.);
    float rip = 0.;
    if(S_NT > 0.5) for(int i = 0; i < 8; i++){
        vec4 T = uTouch[i];
        if(T.z < 0.06) rip += ripple(length(cc - T.xy), S_TIME - T.w, 1.4);
    }
    rip = clamp(rip, -0.45, 0.12);
    float tb = S_BREAK - (length(cc - vec2(0., 1.24)) * 0.5 + h1(cc) * 0.6);
    float off = 0., sc = 1.;
    if(tb > 0.){ off = tb * tb * 1.3 + tb * 0.25; sc = 1. - 0.7 * smoothstep(1.0, 4.0, tb); }
    if(off > 34.) return vec3(0., 1., 0.);
    return vec3(rip - off, sc, 1.);
}

// ---------------------------------------------------------------- trace
struct Hit { vec3 p; vec3 n; float t; int id; float m; vec3 loc; bool isFar; };

vec3 axisN(int ax, vec3 rd){
    vec3 n = vec3(0.);
    if(ax == 0) n.x = -sign(rd.x); else if(ax == 1) n.y = -sign(rd.y); else n.z = -sign(rd.z);
    return n;
}

// does this ray come near any block of a side wall that is currently displaced by a touch?
bool wallActive(vec3 ro, vec3 rd, float side){
    if(side * rd.x <= 0.) return false;
    float tt = (side * HW - ro.x) / rd.x; vec3 q = ro + rd * tt;
    float c = abs(rd.x); float lat = 0.6 * sqrt(max(1. - c * c, 0.)) / max(c, 0.05);
    for(int i = 0; i < 8; i++){
        vec4 T = uTouch[i];
        if(side * T.x < HW - 0.06) continue;
        float age = S_TIME - T.w;
        if(age > 16.5) continue;
        float R = age < 5.2 ? min(age * 2.3 + 0.6, 3.8) : 0.3;
        if(length(q.yz - T.yz) < R + 0.3 + lat) return true;
    }
    return false;
}

bool inWinXY(vec2 q){ return abs(abs(q.x) - 1.0) < 0.5 && q.y > 1.0 && q.y < 2.25; }

// Flat faces are solved exactly in one step; only faces that are currently displaced
// (floor terrain, a touched wall, the front wall while it ripples or breaks) are marched.
Hit trace(vec3 ro, vec3 rd){
    Hit h; h.id = -1; h.isFar = false; h.m = 0.; h.loc = vec3(0.); h.n = vec3(0., 1., 0.); h.p = ro; h.t = 0.;
    rd += vec3(1.1e-5, 1.3e-5, 1.7e-5) * (1. - step(1e-5, abs(rd)));
    int fl = int(S_FLAGS + 0.5);
    bool dispF = S_PIT > 0.001 && (rd.y < 0. || ro.y < 0.5);
    bool dispL = (fl & 1) != 0 && wallActive(ro, rd, -1.), dispR = (fl & 2) != 0 && wallActive(ro, rd, 1.);
    bool furnOn = FURN_ON, floatOn = FLOAT_ON, frontOn = FRONT_ON;
    // which furniture pieces and floating shapes can this ray meet at all? the rest are never evaluated
    gFM = 0; gLM = 0;
    if(furnOn) for(int k = 0; k < 6; k++){
        vec4 os = itemOS(FC[k], FK[k]);
        if(raySph(ro, rd, os.xyz + FB[k].xyz * os.w, FB[k].w * os.w + 0.03)) gFM |= 1 << k;
    }
    if(floatOn) for(int k = 0; k < 5; k++){
        vec4 cs = floatCS(float(k));
        if(raySph(ro, rd, cs.xyz, 0.55 * cs.w)) gLM |= 1 << k;
    }
    // while nothing moves, use the boxes: furniture is only evaluated between the first box entry and the last exit
    bool boxMode = furnOn && S_BREAK <= 0. && S_LIFT <= 0.;
    float tFi = 1e9, tFo = -1.;
    if(boxMode){
        vec3 ird = 1. / rd;
        for(int k = 0; k < 6; k++){
            if((gFM & (1 << k)) == 0) continue;
            vec2 bt = rayBox(ro, ird, FC[k] + FBN[k], FC[k] + FBX[k]);
            if(bt.y > max(bt.x, 0.)){ tFi = min(tFi, max(bt.x, 0.)); tFo = max(tFo, bt.y); }
            else gFM &= ~(1 << k);
        }
    }
    furnOn = furnOn && gFM != 0;
    floatOn = floatOn && gLM != 0;
    // front wall: march its blocks only for rays that land where it ripples or breaks
    bool frontFlat = frontOn && (fl & 4) == 0 && S_BREAK <= 0.;
    if(frontOn && !frontFlat && rd.z < 0.){
        vec2 P0 = (ro + rd * (ro.z / -rd.z)).xy;
        bool hot = false;
        if(S_BREAK > 0.) hot = length(P0 - vec2(0., 1.24)) < 2. * S_BREAK + 0.8 || inWinXY(P0);
        if(!hot && S_NT > 0.5) for(int i = 0; i < 8; i++){
            vec4 T = uTouch[i]; float age = S_TIME - T.w;
            if(T.z < 0.06 && age < 5.2 && length(P0 - T.xy) < min(age * 2.2 + 0.5, 3.8) + 0.4) hot = true;
        }
        frontFlat = !hot;
    }
    bool frontHyb = frontOn && !frontFlat;
    float t = 0.; int prevAx = -1;
    vec3 p = ro; float d = 1e3; int id = -1; float mO = 0.; vec3 locO = vec3(0.);
    vec3 qF = vec3(0.); float scF = 1.;
    float maxOff = S_BREAK > 0. ? S_BREAK * S_BREAK * 1.3 + S_BREAK * 0.25 + 0.6 : 0.6;
    float furnTop = (S_BREAK < 0. ? 2.1 : 3.2) + S_LIFT * 0.3;
    for(int i = 0; i < 100; i++){
        gSteps++;
        p = ro + rd * t;
        bool nearZ = p.z > ZNEAR;
        // ---- exact candidates
        float tA = 1e9; int idA = -1;
        if(rd.y > 0.){ tA = (HC - p.y) / rd.y; idA = 3; }
        else if(!(dispF && nearZ)){ tA = -p.y / rd.y; idA = 0; }
        if(rd.x < 0.){ if(!(dispL && nearZ)){ float tt = (-HW - p.x) / rd.x; if(tt < tA){ tA = tt; idA = 1; } } }
        else { if(!(dispR && nearZ)){ float tt = (HW - p.x) / rd.x; if(tt < tA){ tA = tt; idA = 2; } } }
        if(rd.z < 0.){
            float tt = (ZEND - p.z) / rd.z; if(tt < tA){ tA = tt; idA = 8; }
            if(frontFlat && p.z > 0.){ float tw = p.z / -rd.z; if(tw < tA){ tA = tw; idA = 9; } }
        } else if(!nearZ){ float tt = (ZNEAR + 0.002 - p.z) / rd.z; if(tt < tA){ tA = tt; idA = -2; } }
        // ---- marched parts
        vec3 cell = floor(p / CS);
        vec3 te = ((cell + step(0., rd)) * CS - p) / rd;
        d = 1e3; id = -1;
        bool useExit = false; float ex = 1e3; int exAx = -1;
        bool useExitF = false; float exF = 1e3; int exFAx = -1;
        float dO = 1e3; int idO = -1;
        if(furnOn && !(S_BREAK <= 0. && p.z < 0.)){
            if(boxMode && t < tFi - 0.01) dO = tFi - t - 0.005;
            else if(boxMode && t > tFo + 0.01) dO = 1e3;
            else if(S_BREAK < 0. && p.y > furnTop + 0.25) dO = p.y - furnTop;
            else { vec3 l; vec2 f = furn(p, l); dO = f.x; mO = f.y; locO = l; idO = 5; }
        }
        if(floatOn){ vec3 l; vec2 f = floaters(p, l); if(f.x < dO){ dO = f.x; mO = f.y; locO = l; idO = 6; } }
        if(frontHyb && p.z > -maxOff){
            float dFr = 1e3;
            if(p.z > 0.6) dFr = rd.z < 0. ? (p.z - 0.6) / -rd.z + 0.002 : 1e3;
            else {
                vec2 cc = (cell.xy + 0.5) * CS; vec3 fs = frontSt(cc);
                if(fs.z > 0.5){
                    vec3 q = p - vec3(cc, -CS * 0.5 + fs.x);
                    dFr = sdBox(q, vec3(CS * .5 * fs.y, CS * .5 * fs.y, CS * .5));
                    qF = q; scF = fs.y;
                }
                useExitF = true;
                if(te.x < te.y){ exF = te.x; exFAx = 0; } else { exF = te.y; exFAx = 1; }
            }
            if(dFr < d){ d = dFr; id = 4; }
        }
        if(nearZ){
            if(dispF){
                float dF;
                if(p.y < THF){ dF = p.y + hFloor((cell.xz + 0.5) * CS); useExit = true; } else dF = rd.y < 0. ? (p.y - THF) / -rd.y + 0.002 : 1e3;
                if(dF < d){ d = dF; id = 0; }
            }
            if(dispL){
                float a = p.x + HW, dL;
                if(a < TH){ dL = a + hWall((cell.yz + 0.5) * CS, -1.); useExit = true; } else dL = (a - TH) / -rd.x + 0.002;
                if(dL < d){ d = dL; id = 1; }
            }
            if(dispR){
                float b = HW - p.x, dR;
                if(b < TH){ dR = b + hWall((cell.yz + 0.5) * CS, 1.); useExit = true; } else dR = (b - TH) / rd.x + 0.002;
                if(dR < d){ d = dR; id = 2; }
            }
            if(useExit){
                if(te.x < te.y && te.x < te.z){ ex = te.x; exAx = 0; }
                else if(te.y < te.z){ ex = te.y; exAx = 1; }
                else { ex = te.z; exAx = 2; }
            }
        }
        if(dO < d){ d = dO; id = idO; }
        if(d < 0.0015) break;
        float st = d; int curAx = -1;
        if(useExit && ex + 0.002 < st){ st = ex + 0.002; curAx = exAx; }
        if(useExitF && exF + 0.002 < st){ st = exF + 0.002; curAx = exFAx; }
        if(tA <= st){
            t += tA; p = ro + rd * t;
            if(idA == -2){ prevAx = -1; continue; }
            if(idA == 9){
                if(!inWinXY(p.xy)){ h.p = p; h.t = t; h.id = 4; h.n = vec3(0., 0., 1.); h.loc = vec3(0., 0., 0.125); gFM = 63; gLM = 31; return h; }
                float lx = p.x - sign(p.x);
                float tx = ((rd.x > 0. ? 0.5 : -0.5) - lx) / rd.x;
                float ty = ((rd.y > 0. ? 2.25 : 1.0) - p.y) / rd.y;
                float tr = 0.25 / -rd.z;
                if(min(tx, ty) < tr){
                    t += min(tx, ty); p = ro + rd * t;
                    h.p = p; h.t = t; h.id = 4; h.loc = vec3(0., 0., p.z + 0.125);
                    h.n = tx < ty ? vec3(-sign(rd.x), 0., 0.) : vec3(0., -sign(rd.y), 0.);
                    gFM = 63; gLM = 31;
                    return h;
                }
                t += tr + 0.001; frontFlat = false; prevAx = -1; continue;
            }
            h.p = p; h.t = t; h.id = idA; h.isFar = p.z <= ZNEAR;
            if(idA == 0) h.n = vec3(0., 1., 0.);
            else if(idA == 1) h.n = vec3(1., 0., 0.);
            else if(idA == 2) h.n = vec3(-1., 0., 0.);
            else if(idA == 3) h.n = vec3(0., -1., 0.);
            else h.n = vec3(0., 0., 1.);
            gFM = 63; gLM = 31;
            return h;
        }
        t += st; prevAx = curAx;
        if(t > 60.) break;
    }
    h.p = p; h.t = t; h.id = id; h.m = mO; h.loc = locO;
    bool lat = d < -0.004;
    if(id == 0) h.n = (lat && (prevAx == 0 || prevAx == 2)) ? axisN(prevAx, rd) : vec3(0., 1., 0.);
    else if(id == 1) h.n = (lat && (prevAx == 1 || prevAx == 2)) ? axisN(prevAx, rd) : vec3(1., 0., 0.);
    else if(id == 2) h.n = (lat && (prevAx == 1 || prevAx == 2)) ? axisN(prevAx, rd) : vec3(-1., 0., 0.);
    else if(id == 4){
        vec3 a = abs(qF) / vec3(CS * .5 * scF, CS * .5 * scF, CS * .5);
        if(a.x > a.y && a.x > a.z) h.n = vec3(sign(qF.x), 0., 0.);
        else if(a.y > a.z) h.n = vec3(0., sign(qF.y), 0.);
        else h.n = vec3(0., 0., sign(qF.z));
        h.loc = qF;
    } else if(id == 5 || id == 6){
        vec2 e = vec2(0.002, -0.002);
        h.n = normalize(e.xyy * objD(p + e.xyy) + e.yyx * objD(p + e.yyx) + e.yxy * objD(p + e.yxy) + e.xxx * objD(p + e.xxx));
    }
    gFM = 63; gLM = 31;
    return h;
}

// ---------------------------------------------------------------- shading helpers
float vn(vec2 p){
    // value noise with a quintic fade and a rotated lattice, so cell edges never line up into visible squares
    p = mat2(0.80, -0.60, 0.60, 0.80) * p + 17.3;
    vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.);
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
// a line no thinner than one projector pixel; once it is thinner than the pixel it dims instead of shimmering
float cl(float d, float w, float aa){ return (1. - smoothstep(w, w + aa, d)) * clamp((2. * w + 0.35 * aa) / (2. * w + aa), 0., 1.); }
float gFoot = 0.0012;   // size of one projector pixel per metre of viewing distance, set in render()
vec3 gP = vec3(0.);     // the real wall or floor point this pixel lands on, set in render()
bool furnStill(){ return S_BREAK <= 0. && S_LIFT <= 0.; }
float sshadow(vec3 ro, vec3 rd){
    float res = 1., t = 0.04, tEnd = 3.; vec3 l;
    int keep = gFM;
    if(furnStill()){
        // only pieces whose box (grown by the penumbra) the shadow ray passes; none -> fully lit, no marching
        int m = 0; float t0 = 1e9, t1 = 0.; vec3 ird = 1. / rd;
        for(int k = 0; k < 6; k++){
            vec2 bt = rayBox(ro, ird, FC[k] + FBN[k] - 0.15, FC[k] + FBX[k] + 0.15);
            if(bt.y > max(bt.x, 0.) && bt.x < 3.){ m |= 1 << k; t0 = min(t0, bt.x); t1 = max(t1, bt.y); }
        }
        if(m == 0) return 1.;
        gFM = m; t = max(t, t0); tEnd = min(tEnd, t1);
    }
    for(int i = 0; i < 12; i++){
        float d = furn(ro + rd * t, l).x;
        res = min(res, 7. * d / t);
        t += clamp(d, 0.03, 0.3);
        if(res < 0.02 || t > tEnd) break;
    }
    gFM = keep;
    return clamp(res, 0., 1.);
}
float roomD(vec3 p){
    float d = min(min(p.y, HC - p.y), HW - abs(p.x));
    if(S_BREAK < 0.) d = min(d, p.z);
    if(FURN_ON && gFM != 0){ vec3 l; d = min(d, furn(p, l).x); }
    return d;
}
float roomAO(vec3 p, vec3 n){
    int keep = gFM;
    if(furnStill()){
        // only pieces whose box lies within reach of the probes
        int m = 0; vec3 q = p + n * 0.22;
        for(int k = 0; k < 6; k++){
            vec3 c = FC[k] + 0.5 * (FBN[k] + FBX[k]), hb = 0.5 * (FBX[k] - FBN[k]);
            if(length(max(abs(q - c) - hb, 0.)) < 0.5) m |= 1 << k;
        }
        gFM = m;
    }
    if(roomD(p + n * 0.44) > 0.43){ gFM = keep; return 1.; }
    float o = 0., sc = 1.;
    for(int i = 1; i <= 3; i++){
        float hh = 0.02 + 0.14 * float(i);
        o += max(hh - roomD(p + n * hh), 0.) * sc; sc *= 0.72;
    }
    gFM = keep;
    return clamp(1. - 1.15 * o, 0.3, 1.);
}
// baked sun shadow (x) and AO (y) of the still room's floor and walls; x < 0 = not baked here, compute live
// atlas quadrants: floor | left wall / right wall | front wall, each 4 m x 4 m at the bake's resolution
vec2 bakeUV(vec3 p, int id){
    if(id == 0) return vec2((p.x + HW) / (2. * HW), p.z / DD) * 0.5;
    if(id == 1) return vec2(p.z / DD, p.y / HC) * 0.5 + vec2(0.5, 0.);
    if(id == 2) return vec2(p.z / DD, p.y / HC) * 0.5 + vec2(0., 0.5);
    return vec2((p.x + HW) / (2. * HW), p.y / HC) * 0.5 + vec2(0.5);
}
vec2 bakeAt(vec3 p, vec3 n, int id){
    // also while the furniture only lifts (before it breaks away): its shadows on the floor and walls fade as it rises
    if(uFaceV.x > 6.5 || S_BREAK > 0. || S_PIT > 0.001) return vec2(-1.);
    bool flatF = (id == 0 && n.y > 0.99 && p.y < 0.002) || (id == 1 && n.x > 0.99 && p.x < -HW + 0.002) || (id == 2 && n.x < -0.99 && p.x > HW - 0.002) || (id == 4 && n.z > 0.99 && abs(p.z) < 0.002);
    if(!flatF || p.z < 0. && id != 4) return vec2(-1.);
    return mix(texture(sTD2DInputs[1], bakeUV(p, id)).xy, vec2(1.), clamp(S_LIFT * 1.4, 0., 1.));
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
// wood: long soft streaks along the grain plus a slow growth-ring wave
vec3 woodC(vec2 g, vec3 base){
    float st = vn(vec2(g.x * 34., g.y * 2.2));
    float ring = 0.5 + 0.5 * sin(g.x * 70. + vn(g * vec2(3., 0.6)) * 7.);
    return base * (0.80 + 0.22 * st + 0.08 * ring);
}
// a fabric's fine weave, faint so it reads as cloth rather than a pattern
float weave(vec2 g){ return 0.95 + 0.08 * vn(g * 90.); }

// colour (rgb) and gloss (a) of each material, in the piece's own space l
vec4 furnCol(float m, vec3 l){
    if(m < 10.5) return vec4(woodC(vec2(l.x, l.z), vec3(0.70, 0.53, 0.37)), 0.3);                       // bed frame, oak
    if(m < 11.5) return vec4(vec3(0.90, 0.89, 0.86) * weave(l.xz), 0.04);                                // sheet
    if(m < 12.5) return vec4(vec3(0.94, 0.93, 0.91) * weave(l.xz * 1.3), 0.03);                         // pillow
    if(m < 13.5){                                                                                         // linen duvet, faint stripes
        vec3 c = mix(vec3(0.78, 0.62, 0.59), vec3(0.84, 0.71, 0.68), smoothstep(0.40, 0.5, abs(fract(l.z * 4.5) - 0.5)));
        return vec4(c * weave(l.xz), 0.03);
    }
    if(m < 14.5){                                                                                         // painted chest of drawers, brass knobs
        float gr = gline(l.y - 0.02, 0.25, 0.004, 0.003);
        float knob = 1. - smoothstep(0.02, 0.026, length(vec2(l.z, fract((l.y - 0.02) / 0.25) * 0.25 - 0.125)));
        vec3 c = vec3(0.56, 0.64, 0.58) * (0.97 + 0.05 * vn(l.yz * 30.)) * (1. - 0.45 * gr);
        if(l.x > 0.28) c = mix(c, vec3(0.80, 0.63, 0.36), knob);
        return vec4(c, 0.25 + 0.4 * knob);
    }
    if(m < 15.5) return vec4(vec3(1.0, 0.90, 0.74) * weave(vec2(atan(l.x, l.z + .15), l.y) * 0.4), 0.);  // lamp shade, lit from inside
    if(m < 16.5) return vec4(0.11, 0.11, 0.12, 0.6);                                                     // black metal
    if(m < 17.5) return vec4(vec3(0.68, 0.37, 0.25) * (0.9 + 0.15 * vn(l.xy * 40.)), 0.1);              // terracotta pot
    if(m < 18.5) return vec4(vec3(0.26, 0.44, 0.28) * (0.8 + 0.3 * step(0.5, fract(atan(l.z - .18, l.x - .05) * 1.6))), 0.2);
    if(m < 19.5){                                                                                         // bookcase, white oak, books in the shelves
        vec3 c = woodC(vec2(l.z, l.y), vec3(0.80, 0.70, 0.56));
        if(l.x < -0.17 && abs(l.z) < 0.34 && l.y > 0.06 && l.y < 1.9){
            float by = l.y - .06; float row = floor(by / .46); float sh = (by - row * .46 - .03) / .38;
            c *= 0.55;
            if(sh > 0. && sh < 1. && row < 3.5){
                float b = floor(l.z / 0.045); float hh = h1(vec2(b, row));
                if(sh < 0.62 + hh * 0.36){
                    c = 0.5 + 0.45 * cos(6.2831 * (hh + vec3(0., 0.33, 0.67)));
                    c = mix(c, vec3(0.60, 0.56, 0.50), 0.55);
                    c *= 0.72 + 0.28 * smoothstep(0., 0.006, abs(fract(l.z / 0.045) - 0.5) * 0.045 - 0.002);
                    c = mix(c, c * 1.35, step(abs(sh - 0.3), 0.025));
                }
            }
        }
        return vec4(c, 0.15);
    }
    if(m < 20.5) return vec4(woodC(vec2(l.x, l.z), vec3(0.72, 0.55, 0.38)), 0.4);                       // desk top, oak
    if(m < 21.5) return vec4(0.88, 0.88, 0.86, 0.3);                                                     // desk sides, white
    if(m < 22.5) return vec4(vec3(0.70, 0.40, 0.33) * weave(l.xz + l.y), 0.05);                         // chair cushions, terracotta fabric
    if(m < 23.5) return vec4(mix(vec3(0.20, 0.36, 0.60), vec3(0.46, 0.58, 0.36), smoothstep(0.52, 0.56, vn(l.xy * 16. + l.z * 9.))), 0.7);
    if(m < 24.5) return vec4(0.80, 0.62, 0.30, 0.2);                                                     // mustard book
    if(m < 25.5) return vec4(mix(vec3(0.86, 0.66, 0.28), vec3(0.72, 0.26, 0.23), 1. - smoothstep(0.03, 0.036, abs(l.y - .17))), 0.5);
    if(m < 26.5) return vec4(0.94, 0.93, 0.91, 0.4);                                                     // dice
    return vec4(woodC(vec2(l.y, l.x + l.z), vec3(0.62, 0.45, 0.30)), 0.3);                              // chair legs, wood
}

// ---------------------------------------------------------------- shade
vec3 shade(Hit h, vec3 rd){
    if(h.id < 0) return vec3(0.);
    vec3 p = h.p, n = h.n; float t = h.t; int id = h.id;
    bool obj = (id == 5 || id == 6);
    bool corr = h.isFar || p.z < -0.26;
    float ndv = max(dot(n, -rd), 0.);
    float aa = max(0.0012, gFoot) * t / max(abs(dot(n, rd)), 0.15);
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
        alb = woodC(vec2(p.x + po, p.z), vec3(0.64, 0.46, 0.31)) * tone;
        float jo = max(gline(p.x, 0.24, 0.0025, aa), gline(p.z + po, 1.3, 0.0025, aa));
        alb *= 1. - 0.35 * jo;
        gloss = 0.3;
        vec2 r = (p.xz - vec2(0., 1.95)) / vec2(0.78, 1.1); float rr = length(r);
        if(rr < 1.){
            vec3 rug = vec3(0.88, 0.85, 0.78);
            rug = mix(rug, vec3(0.44, 0.50, 0.62), smoothstep(0.80, 0.815, rr) * (1. - smoothstep(0.925, 0.94, rr)));
            rug = mix(rug, vec3(0.74, 0.50, 0.42), smoothstep(0.50, 0.51, rr) * (1. - smoothstep(0.54, 0.55, rr)));
            rug *= 0.88 + 0.16 * vn(p.xz * 70.) + 0.05 * vn(p.xz * 13.);
            alb = mix(alb, rug, smoothstep(1.0, 0.985, rr)); gloss = 0.02;
        }
        if(corr){ alb = vec3(0.90, 0.86, 0.84); gloss = 0.35; }
    } else if(id == 1 || id == 2 || id == 4){
        alb = vec3(0.79, 0.77, 0.85) * mix(1.02, 0.95, p.y / HC) * (0.975 + 0.04 * vn(vec2(p.y * 3., (p.z + p.x) * 3.)) + 0.02 * vn(vec2(p.y, p.z + p.x) * 45.));
        if(p.y < 0.09){ alb = vec3(0.95, 0.94, 0.97) * (0.92 + 0.08 * smoothstep(0.075, 0.09, p.y) + 0.0); gloss = 0.3; }
        if(corr && id != 4) alb = vec3(0.93, 0.93, 0.97);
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
        if((h.m > 10.5 && h.m < 13.5) || (h.m > 21.5 && h.m < 22.5)){
            vec2 g = h.loc.xz * 6.;
            n = normalize(n + 0.16 * vec3(vn(g) - 0.5, 0., vn(g.yx + 7.) - 0.5));
            ndv = max(dot(n, -rd), 0.);
        }
        if(h.m > 14.5 && h.m < 15.5) emi = 0.7;
    } else if(id == 8){
        alb = vec3(1.0, 0.98, 0.94); emi = 0.6;
    }
    float rib = 0., ribD = 1e3;
    if(h.isFar || (p.z < -1.5 && id != 4 && !obj)){ ribD = abs(fract(pl.z / 3.0 + 0.5) - 0.5) * 3.0; rib = core(ribD, 0.07, aa); }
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
    float ao = 1., shB = -1.;
    if(nearRoom && gr < 0.5){
        vec2 B = bakeAt(p, n, id);
        if(B.x >= 0.){ shB = B.x; ao = B.y; } else ao = roomAO(p, n);
    }

    vec3 col;
    bool needPaint = (g < 0.5) || gflash > 0.01;
    vec3 colP = vec3(0.);
    if(needPaint && gr < 0.5){
        float sh = 1.;
        if(shB >= 0.) sh = shB;
        else if(lit * ndl > 0.01 && FURN_ON && !h.isFar) sh = sshadow(p + n * 0.02, SUN);
        vec3 amb = mix(vec3(0.36, 0.36, 0.42), vec3(0.64, 0.67, 0.76), 0.5 + 0.5 * n.y);
        vec3 wfill = vec3(0.);
        if(nearRoom){
            for(int i = 0; i < 2; i++){
                vec3 L = vec3(i == 0 ? -1.0 : 1.0, 1.62, -0.05) - p; float d2 = dot(L, L); L /= sqrt(d2);
                wfill += vec3(0.80, 0.88, 1.0) * (0.25 + 0.75 * max(dot(n, L), 0.)) * 0.50 / (1. + d2 * 0.45) * clamp(-L.z * 3. + 0.15, 0., 1.);
            }
            wfill *= 1. - frontGone * 0.6;
        }
        vec3 bL = vec3(-0.35, 0.0, 1.9) - p; float bd2 = dot(bL, bL);
        vec3 bounce = vec3(1.0, 0.74, 0.58) * 0.42 / (1. + bd2 * 0.8) * (0.35 + 0.65 * max(dot(n, bL / sqrt(bd2)), 0.)) * (1. - frontGone) * (nearRoom ? 1. : 0.);
        vec3 lp = vec3(-1.63, 1.02 + S_LIFT * 0.22, 3.05); vec3 ldv = lp - p; float ld = length(ldv);
        vec3 lamp = vec3(1.0, 0.68, 0.38) * 0.95 / (1. + ld * ld * 2.6) * (0.3 + 0.7 * max(dot(n, ldv / ld), 0.)) * (1. - frontGone);
        vec3 sunc = vec3(2.45, 2.02, 1.48) * (id == 0 ? 0.85 : 1.0);
        vec3 hv = normalize(SUN - rd);
        float spec = pow(max(dot(n, hv), 0.), 60.) * lit * sh * gloss * 1.6;
        float fres = pow(1. - ndv, 4.) * (0.05 + gloss * 0.25);
        colP = alb * ((amb + wfill + bounce) * ao + sunc * lit * ndl * sh + lamp * (0.5 + 0.5 * ao)) + alb * emi;
        colP += vec3(1.0, 0.95, 0.85) * spec + vec3(0.80, 0.86, 1.0) * fres * ao;
        colP *= 1. - 0.12 * rib;
        colP = mix(colP, vec3(1.25, 1.2, 1.08), bar);
        colP += vec3(1.0, 0.95, 0.85) * barG * 0.12 * (1. - bar);
        colP = mix(colP, vec3(0.88, 0.86, 0.86), 1. - exp(-max(-p.z, 0.) * 0.09));
        if(corr) colP *= 0.80;
        // film-like curve: deeper darks, highlights that roll off, a touch less saturation
        vec3 x = colP * 0.95;
        colP = clamp(x * (2.51 * x + 0.03) / (x * (2.43 * x + 0.59) + 0.14), 0., 1.);
        colP = mix(vec3(dot(colP, vec3(0.299, 0.587, 0.114))), colP, 0.92);
    }
    // ---- grey block room
    {
        vec3 albG = mix(vec3(0.60, 0.62, 0.66), alb, 0.12);
        vec3 K = normalize(vec3(0.35, 0.7, 0.6));
        vec3 hemi = mix(vec3(0.26, 0.27, 0.32), vec3(0.50, 0.51, 0.55), 0.5 + 0.5 * n.y);
        vec3 colG = albG * (hemi * (0.35 + 0.65 * ao) + vec3(0.34) * max(dot(n, K), 0.) + vec3(0.50, 0.45, 0.38) * lit * ndl + 0.14 * ndv);
        colG *= 1. - 0.20 * (1. - smoothstep(0.0, 0.04, ld1));
        colG += vec3(0.10) * pow(1. - ndv, 3.);
        float gl = cl(ld1, 0.0042, aa);
        colG = mix(colG, vec3(0.95, 0.96, 0.98), gl * 0.86);
        colG += vec3(0.9, 0.95, 1.0) * exp(-ld1 / 0.02) * 0.07;
        colG *= 1. - 0.10 * rib;
        colG = mix(colG, vec3(0.86), bar);
        colG = mix(colG, vec3(0.50, 0.52, 0.57), 1. - exp(-max(-p.z, 0.) * 0.03));
        col = mix(colP, colG, g);
        col += vec3(1.0) * gflash * (0.22 + 0.78 * gl);
    }

    // ---- green line space
    if(gr > 0.5 || wave > 0.01){
        vec3 G = vec3(0.08, 1.0, 0.50);
        vec3 Gc = mix(G, vec3(0.85, 1.0, 0.92), 0.45);
        float fade = exp(-t * 0.042);
        float ld2 = obj ? 1e3 : lineD(pl, nl, 1.0);
        float c1 = cl(ld1, 0.0032, aa), c2 = cl(ld2, 0.009, aa);
        float halo = exp(-ld1 / 0.012) * 0.05 + exp(-ld2 / 0.03) * 0.12;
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
        colN += (Gc * rib + G * exp(-ribD / 0.08) * 0.12) * fade * (id == 0 ? 0.45 : 1.05);
        colN += vec3(0.30, 1.0, 0.62) * (bar * 0.55 + barG * 0.06 * (1. - bar)) * fade;
        if(id == 8) colN = G * (0.35 + 0.5 * exp(-length(p.xy - vec2(0., 1.5)) * 0.9)) * fade;
        if(id == 6){
            float kk = floor(h.m / 100.) - 1.; float mat = h.m - 100. * (kk + 1.); vec3 nq = n;
            nq.xz = rot(S_TIME * 0.25 + kk) * nq.xz; nq.xy = rot(0.3 * sin(S_TIME * 0.19 + kk * 2.)) * nq.xy;
            vec3 qs = floor(h.loc / 0.1);
            float ph = fract((qs.y * 0.1 + qs.x * 0.05) * 1.2 + S_TIME * 0.07 + kk * 0.37);
            // painted phase: the colours the thing had in the room
            vec4 fcl = furnCol(mat, h.loc); vec3 pal = fcl.rgb;
            vec3 Lk = normalize(vec3(0.3, 0.8, 0.5));
            float lam = 0.35 + 0.65 * max(dot(n, Lk), 0.);
            float spc = pow(max(dot(n, normalize(Lk - rd)), 0.), 40.);
            float rim = pow(1. - ndv, 3.);
            float lo = lineD(h.loc, nq, 0.1);
            float lc = core(lo, 0.0035, aa / max(S_FLOAT, 0.05));
            if(ph < 0.333) colN = pal * lam + vec3(1.0) * spc * (0.2 + fcl.a) + mix(pal, vec3(1.), 0.6) * rim * 0.45 + (abs(mat - 15.) < 0.5 ? pal * 0.6 : vec3(0.));
            else if(ph < 0.666) colN = mix(vec3(0.66, 0.69, 0.75) * lam * (1. - 0.2 * (1. - smoothstep(0., 0.02, lo))), vec3(1.), lc * 0.9) + G * rim * 0.3;
            else colN = vec3(0.0, 0.035, 0.03) + mix(G, pal, 0.55) * (lc * 1.2 + exp(-lo / 0.012) * 0.25) + mix(G, pal, 0.5) * rim * 0.35;
        }
        col = mix(col, colN, gr);
        col += vec3(0.65, 1.0, 0.82) * wave * 0.5 * (0.04 + 0.96 * min(lines, 1.)) * (1. - S_CALM * 0.6) * step(-39., S_GREENZ);
    }

    // ---- touch light rings and lit blocks
    float ring = 0., press = 0., flatR = 0.;
    if(S_NT > 0.5) for(int i = 0; i < 8; i++){
        vec4 T = uTouch[i]; float age = S_TIME - T.w;
        float r = length(p - T.xyz);
        float rf = (r - age * 1.7);
        float life = smoothstep(0., 0.1, age) * (1. - smoothstep(1.4, 2.4, age));
        ring += exp(-pow(rf / 0.045, 2.)) * life;
        // the same ring, measured on the real flat wall: for a moment the true flat surface shows through
        float rr2 = length(gP - T.xyz);
        flatR += exp(-pow((rr2 - age * 1.7) / 0.45, 2.)) * life;
        if(id == 1 || id == 2){
            vec2 tc = (floor(T.yz / CS) + 0.5) * CS;
            if(abs(cc.y - tc.x) < 0.01 && abs(cc.z - tc.y) < 0.01 && abs(abs(T.x) - HW) < 0.06 && sign(T.x) == sign(p.x))
                press += smoothstep(0., 0.2, age) * (1. - smoothstep(1.5, 15., age));
        }
    }
    vec3 ringC = mix(vec3(1.0), vec3(0.55, 1.0, 0.78), gr);
    col += ringC * ring * mix(0.45, 0.85, gr) + vec3(0.25, 1.0, 0.6) * press * (0.35 + 0.45 * exp(-ld1 / 0.03) + 0.45 * (1. - abs(n.x))) * gr;
    if(flatR > 0.002){
        vec3 rn = gP.y < 0.001 ? vec3(0., 1., 0.) : (gP.z < 0.001 ? vec3(0., 0., 1.) : vec3(1., 0., 0.));
        float fa = gFoot * length(gP - vec3(uS[18], uS[19], uS[20])) * 1.5;
        float fg = cl(lineD(gP, rn, 0.5), 0.0065, fa);
        float fk = clamp(flatR, 0., 1.);
        col *= 1. - 0.4 * fk * gr;
        col = mix(col, vec3(1.0), fk * (0.06 + 0.94 * fg));
    }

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
        vec2 u = vec2(p.z - 1.7, p.y - 1.15);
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

vec3 render(vec3 eye, vec3 P){
    vec3 rd = normalize(P - eye);
    gP = P;
    gFoot = (P.y < 0.001 ? 0.0039 : 0.0023) / max(length(P - eye), 0.3);
    Hit h = trace(eye, rd);
    return shade(h, rd);
}

// nearest inner face of the real booth along a ray; returns t (or -1), P and whether it is projected
float realHit(vec3 ro, vec3 rd, out vec3 P, out bool proj){
    float best = 1e9; P = vec3(0.); proj = false;
    if(rd.y < 0.){ float t = -ro.y / rd.y; vec3 q = ro + rd * t; if(t > 0. && abs(q.x) <= HW && q.z >= 0. && q.z <= DD && t < best){ best = t; P = q; proj = true; } }
    if(rd.z < 0.){ float t = -ro.z / rd.z; vec3 q = ro + rd * t; if(t > 0. && abs(q.x) <= HW && q.y >= 0. && q.y <= HC && t < best){ best = t; P = q; proj = q.y <= HP; } }
    if(rd.x < 0.){ float t = (-HW - ro.x) / rd.x; vec3 q = ro + rd * t; if(t > 0. && q.z >= 0. && q.z <= DD && q.y >= 0. && q.y <= HC && t < best){ best = t; P = q; proj = q.y <= HP; } }
    if(rd.x > 0.){ float t = (HW - ro.x) / rd.x; vec3 q = ro + rd * t; if(t > 0. && q.z >= 0. && q.z <= DD && q.y >= 0. && q.y <= HC && t < best){ best = t; P = q; proj = q.y <= HP; } }
    return best < 1e8 ? best : -1.;
}
float capHit(vec3 ro, vec3 rd, vec3 pa, vec3 pb, float ra){
    vec3 ba = pb - pa, oa = ro - pa;
    float baba = dot(ba, ba), bard = dot(ba, rd), baoa = dot(ba, oa), rdoa = dot(rd, oa), oaoa = dot(oa, oa);
    float a = baba - bard * bard, b = baba * rdoa - baoa * bard, c = baba * oaoa - baoa * baoa - ra * ra * baba;
    float hh = b * b - a * c;
    if(hh >= 0.){
        float t = (-b - sqrt(hh)) / a; float y = baoa + t * bard;
        if(y > 0. && y < baba) return t;
        vec3 oc = (y <= 0.) ? oa : ro - pb;
        b = dot(rd, oc); c = dot(oc, oc) - ra * ra; hh = b * b - c;
        if(hh > 0.) return -b - sqrt(hh);
    }
    return -1.;
}

// ---------------------------------------------------------------- 3D drawing view
float segD(vec3 ro, vec3 rd, vec3 a, vec3 b, out float tr){
    vec3 ab = b - a, ao = ro - a;
    float d1 = dot(ab, ab), d2 = dot(ab, rd), d3 = dot(ab, ao), d4 = dot(rd, ao);
    float den = d1 - d2 * d2;
    float sg = den > 1e-6 ? clamp((d3 - d2 * d4) / den, 0., 1.) : 0.;
    tr = max(sg * d2 - d4, 0.);
    return length(ao + tr * rd - sg * ab);
}
float sphT(vec3 ro, vec3 rd, vec3 c, float r){
    vec3 oc = ro - c; float b = dot(oc, rd), cc = dot(oc, oc) - r * r, hh = b * b - cc;
    return hh < 0. ? -1. : -b - sqrt(hh);
}
vec3 gLine; float gPix, gOrtho;
void seg(inout vec3 col, vec3 ro, vec3 rd, vec3 a, vec3 b, vec3 c, float w){
    float tr; float dd = segD(ro, rd, a, b, tr);
    float px = gOrtho > 0.5 ? gPix : max(tr, 0.2) * gPix;
    col = mix(col, c, 1. - smoothstep(w * px * 0.5, w * px * 0.5 + px, dd));
}
vec3 camToBooth(vec3 c){
    float th = radians(uV[8]), ps = radians(uV[7]);
    float y1 = c.y * cos(th) + c.z * sin(th), z1 = -c.y * sin(th) + c.z * cos(th);
    return vec3(c.x * cos(ps) + z1 * sin(ps), y1, -c.x * sin(ps) + z1 * cos(ps)) + vec3(uV[4], uV[5], uV[6]);
}

// visitor's gaze: s = screen offset of the eye view (x scaled by its aspect, y in -0.5..0.5)
const float EYE_F = 0.62, EYE_ASP = 788. / 513.;
vec3 eyeRay(vec3 eye, vec2 s){
    vec3 ww = normalize(vec3(uS[24], uS[25], uS[26]) - eye), uu = normalize(cross(ww, vec3(0., 1., 0.))), vv = cross(uu, ww);
    return normalize(ww * EYE_F + uu * s.x + vv * s.y);
}

vec3 view3d(vec2 uv, vec3 eye){
    float asp = uTDOutputInfo.res.z / uTDOutputInfo.res.w;
    vec3 cam = vec3(uS[21], uS[22], uS[23]), ta = vec3(uS[27], uS[28], uS[29]);
    vec3 ww = normalize(ta - cam), uu = normalize(cross(ww, vec3(0., 1., 0.))), vv = cross(uu, ww);
    vec2 s = (uv - 0.5) * vec2(asp, 1.);
    vec3 ro = cam, rd;
    gOrtho = uV[0];
    if(gOrtho > 0.5){ ro = cam + (uu * s.x + vv * s.y) * 2. * uV[1]; rd = ww; gPix = 2. * uV[1] / uTDOutputInfo.res.w; }
    else { rd = normalize(ww * 1.15 + uu * s.x + vv * s.y); gPix = 1. / (1.15 * uTDOutputInfo.res.w); }
    vec3 P; bool proj;
    float t = realHit(ro, rd, P, proj);
    vec3 col = vec3(0.020, 0.022, 0.028);
    // ground outside the booth: a faint 1 m grid for scale
    if(t < 0. && rd.y < 0.){
        float tf = -ro.y / rd.y; vec3 q = ro + rd * tf; float aa = (gOrtho > 0.5 ? 1. : tf) * gPix * 1.5;
        float g1 = max(gline(q.x, 1.0, 0.006, aa), gline(q.z, 1.0, 0.006, aa));
        col = vec3(0.030, 0.032, 0.040) + vec3(0.07, 0.08, 0.10) * g1 * exp(-length(q.xz - vec2(0., 2.)) * 0.12);
    }
    if(t > 0.) col = proj ? render(eye, P) * (0.96 * uV[2]) + vec3(0.012, 0.013, 0.016) : vec3(0.040, 0.042, 0.050);
    float tS = t > 0. ? t : 1e9;
    // ---- visitor: head, body, hands
    if(uV[27] > 0.5){
        vec3 hd = vec3(uV[18], uV[19], uV[20]), hl = vec3(uV[21], uV[22], uV[23]), hr = vec3(uV[24], uV[25], uV[26]);
        float tb = capHit(ro, rd, vec3(hd.x, 0.12, hd.z), vec3(hd.x, hd.y - 0.30, hd.z), 0.15);
        float th = sphT(ro, rd, hd, 0.11);
        float t1 = sphT(ro, rd, hl, 0.05), t2 = sphT(ro, rd, hr, 0.05);
        float tp = 1e9; vec3 bc = vec3(0.);
        if(tb > 0. && tb < tp){ tp = tb; bc = vec3(0.30, 0.32, 0.38); }
        if(th > 0. && th < tp){ tp = th; bc = vec3(0.62, 0.64, 0.70); }
        if(t1 > 0. && t1 < tp){ tp = t1; bc = vec3(0.95, 0.80, 0.35); }
        if(t2 > 0. && t2 < tp){ tp = t2; bc = vec3(0.95, 0.80, 0.35); }
        if(tp < tS + 0.3){ col = bc * (0.55 + 0.45 * clamp(1. - (tp - length(ro - hd)) * 0.6, 0., 1.)); tS = tp; }
        vec3 sh = vec3(hd.x, hd.y - 0.32, hd.z);
        seg(col, ro, rd, sh, hl, vec3(0.75, 0.66, 0.35), 1.5);
        seg(col, ro, rd, sh, hr, vec3(0.75, 0.66, 0.35), 1.5);
    }
    // ---- gaze: the eye view's frame as a short pyramid, and a line to the point being looked at
    {
        vec3 gc = vec3(1.0, 0.55, 0.78);
        vec3 c0 = eye + eyeRay(eye, vec2( 0.5 * EYE_ASP,  0.5)) * 0.9, c1 = eye + eyeRay(eye, vec2(-0.5 * EYE_ASP,  0.5)) * 0.9;
        vec3 c2 = eye + eyeRay(eye, vec2(-0.5 * EYE_ASP, -0.5)) * 0.9, c3 = eye + eyeRay(eye, vec2( 0.5 * EYE_ASP, -0.5)) * 0.9;
        seg(col, ro, rd, eye, c0, gc * 0.7, 1.0); seg(col, ro, rd, eye, c1, gc * 0.7, 1.0);
        seg(col, ro, rd, eye, c2, gc * 0.7, 1.0); seg(col, ro, rd, eye, c3, gc * 0.7, 1.0);
        seg(col, ro, rd, c0, c1, gc, 1.4); seg(col, ro, rd, c1, c2, gc, 1.4); seg(col, ro, rd, c2, c3, gc, 1.4); seg(col, ro, rd, c3, c0, gc, 1.4);
        vec3 gzP; bool gproj;
        float tg = realHit(eye, eyeRay(eye, vec2(0.)), gzP, gproj);
        if(tg > 0.){
            seg(col, ro, rd, eye, gzP, gc * 0.55, 1.0);
            float tq = sphT(ro, rd, gzP, 0.06); if(tq > 0.) col = gc;
        }
    }
    // ---- booth outline: floor, projection limit at 2.75 m, ceiling at 3.0 m
    vec3 lc = vec3(0.55, 0.58, 0.66);
    vec3 A = vec3(-HW, 0., 0.), B = vec3(HW, 0., 0.), C = vec3(HW, 0., DD), D = vec3(-HW, 0., DD);
    seg(col, ro, rd, A, B, lc, 1.2); seg(col, ro, rd, B, C, lc, 1.2); seg(col, ro, rd, C, D, lc * 0.6, 1.0); seg(col, ro, rd, D, A, lc, 1.2);
    vec3 up = vec3(0., HP, 0.), u2 = vec3(0., HC, 0.);
    seg(col, ro, rd, A, A + u2, lc, 1.2); seg(col, ro, rd, B, B + u2, lc, 1.2); seg(col, ro, rd, C, C + u2, lc, 1.2); seg(col, ro, rd, D, D + u2, lc, 1.2);
    seg(col, ro, rd, A + up, B + up, lc * 0.8, 1.0); seg(col, ro, rd, B + up, C + up, lc * 0.8, 1.0); seg(col, ro, rd, D + up, A + up, lc * 0.8, 1.0);
    seg(col, ro, rd, A + u2, B + u2, lc * 0.5, 1.0); seg(col, ro, rd, B + u2, C + u2, lc * 0.5, 1.0); seg(col, ro, rd, D + u2, A + u2, lc * 0.5, 1.0);
    // ---- depth camera: body and field of view, green while it sees the head
    if(uV[14] > 0.5){
        vec3 cp = vec3(uV[4], uV[5], uV[6]);
        vec3 cc = uV[13] > 0.5 ? vec3(0.30, 0.95, 0.50) : vec3(1.0, 0.35, 0.30);
        float tx = tan(radians(uV[9] * 0.5)), ty = tan(radians(uV[10] * 0.5));
        float len = min(uV[12], 3.2);
        vec3 f0 = camToBooth(normalize(vec3(tx, ty, 1.)) * len), f1 = camToBooth(normalize(vec3(-tx, ty, 1.)) * len);
        vec3 f2 = camToBooth(normalize(vec3(-tx, -ty, 1.)) * len), f3 = camToBooth(normalize(vec3(tx, -ty, 1.)) * len);
        seg(col, ro, rd, cp, f0, cc * 0.75, 1.0); seg(col, ro, rd, cp, f1, cc * 0.75, 1.0); seg(col, ro, rd, cp, f2, cc * 0.75, 1.0); seg(col, ro, rd, cp, f3, cc * 0.75, 1.0);
        seg(col, ro, rd, f0, f1, cc * 0.5, 1.0); seg(col, ro, rd, f1, f2, cc * 0.5, 1.0); seg(col, ro, rd, f2, f3, cc * 0.5, 1.0); seg(col, ro, rd, f3, f0, cc * 0.5, 1.0);
        if(uV[13] > 0.5 && uV[27] > 0.5) seg(col, ro, rd, cp, vec3(uV[18], uV[19], uV[20]), cc, 1.6);
        float tc = sphT(ro, rd, cp, 0.07); if(tc > 0.) col = cc;
    }
    // ---- lidars: one per wall, scan plane a few cm in front of it, a line to each detected hand
    if(uV[17] > 0.5){
        float lh = uV[15], of = uV[16];
        vec3 lcol = vec3(0.35, 0.75, 1.0);
        for(int w = 0; w < 3; w++){
            vec3 lp, a0, a1, a2, a3;
            if(w == 0){ lp = vec3(0., lh, of); a0 = vec3(-HW, 0., of); a1 = vec3(HW, 0., of); a2 = vec3(HW, HP, of); a3 = vec3(-HW, HP, of); }
            else {
                float sx = w == 1 ? -HW + of : HW - of;
                lp = vec3(sx, lh, DD * 0.5); a0 = vec3(sx, 0., 0.); a1 = vec3(sx, 0., DD); a2 = vec3(sx, HP, DD); a3 = vec3(sx, HP, 0.);
            }
            seg(col, ro, rd, lp, a0, lcol * 0.35, 0.8); seg(col, ro, rd, lp, a1, lcol * 0.35, 0.8);
            seg(col, ro, rd, lp, 0.5 * (a0 + a1), lcol * 0.25, 0.8);
            float tl = sphT(ro, rd, lp, 0.06); if(tl > 0.) col = lcol;
            int k = 28 + w * 4;
            if(uV[k + 3] > 0.5){
                vec3 hp = vec3(uV[k], uV[k + 1], uV[k + 2]);
                seg(col, ro, rd, lp, hp, vec3(1.0, 0.95, 0.4), 2.0);
                float tq = sphT(ro, rd, hp, 0.07); if(tq > 0.) col = vec3(1.0, 0.95, 0.4);
            }
        }
    }
    return col;
}

void main(){
    int f = int(uFaceV.x + 0.5);
    vec2 uv = vUV.st;
    vec3 eye = vec3(uS[18], uS[19], uS[20]);
    vec3 col = vec3(0.);
    if(f == 0) col = render(eye, vec3(mix(-HW, HW, uv.x), uv.y * HP, 0.));
    else if(f == 1) col = render(eye, vec3(-HW, uv.y * HP, DD * (1. - uv.x)));
    else if(f == 2) col = render(eye, vec3(HW, uv.y * HP, DD * uv.x));
    else if(f == 3) col = render(eye, vec3(mix(-HW, HW, uv.x), 0., DD * (1. - uv.y)));
    else if(f == 4){
        // what the tracked visitor sees, looking at the gaze point drive puts in uS[24..26]
        vec3 rd = eyeRay(eye, (uv - 0.5) * vec2(uTDOutputInfo.res.z / uTDOutputInfo.res.w, 1.));
        vec3 P; bool proj;
        float t = realHit(eye, rd, P, proj);
        col = vec3(0.016, 0.017, 0.022);
        if(t > 0.) col = proj ? render(eye, P) * 0.96 + 0.006 : vec3(0.035, 0.036, 0.042);
    }
    else if(f == 7){
        // light bake: which quadrant, the surface point there, its sun shadow and AO
        vec2 q = fract(uv * 2.); int qd = int(uv.x >= 0.5) + 2 * int(uv.y >= 0.5);
        vec3 P, N; int id;
        if(qd == 0){ P = vec3(mix(-HW, HW, q.x), 0., q.y * DD); N = vec3(0., 1., 0.); id = 0; }
        else if(qd == 1){ P = vec3(-HW, q.y * HC, q.x * DD); N = vec3(1., 0., 0.); id = 1; }
        else if(qd == 2){ P = vec3(HW, q.y * HC, q.x * DD); N = vec3(-1., 0., 0.); id = 2; }
        else { P = vec3(mix(-HW, HW, q.x), q.y * HC, 0.); N = vec3(0., 0., 1.); id = 4; }
        vec3 SUN = normalize(vec3(0.34, 0.60, -0.72));
        float sh = dot(N, SUN) > 0. ? sshadow(P + N * 0.02, SUN) : 1.;
        fragColor = vec4(sh, roomAO(P, N), 0., 1.);
        return;
    }
    else col = view3d(uv, eye);
    if(uFaceV.y > 0.5) col = vec3(float(gSteps) / 60., float(gFurn) / 60., float(gFloat) / 60.);
    fragColor = TDOutputSwizzle(vec4(col, 1.0));
}
