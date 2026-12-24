// 「Flat Depth」 데모 영상 본체.
// 가상 장면(worlds.js)을 추적된 눈에서 면마다 off-axis로 렌더 → 실제 벽 3면·바닥에 붙임(venue.js) → 3인칭/1인칭 카메라로 촬영 → 자막 합성.
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {makeMorph, makeTransition, makeInteraction} from './worlds.js';
import {makeVenue} from './venue.js';
import {makeFDTex} from './fd.js'; // ?fdtex=폴더: 투사 그림을 Flat Depth TD 비주얼(fd_frag.glsl, fdgl.py로 미리 렌더)로. ?eyes: 프레임별 투사 시점 출력
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const Q = new URLSearchParams(location.search);
const VID = Q.get('v') || '1', RECORD = Q.has('record');
const FRAMES = Q.has('frames') ? Q.get('frames').split(',').map(Number) : Q.has('t') ? [+Q.get('t')] : null;
const W = 1920, H = 1080, FPS = 30;
const post = (p, b) => fetch(p, {method: 'POST', body: b}).catch(() => {});
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
// 키프레임 [[t, ...값]]: 키마다 잠깐 멈추는 보간(사람 동선) / 멈추지 않는 Catmull-Rom(카메라)
function keyAt(keys, t) {
  let i = 0; while (i < keys.length - 2 && keys[i + 1][0] <= t) i++;
  const a = keys[i], b = keys[i + 1], k = ss(a[0], b[0], t);
  return a.slice(1).map((x, j) => x + (b[j + 1] - x) * k);
}
function crAt(keys, t) {
  const n = keys.length; let i = 0; while (i < n - 2 && keys[i + 1][0] <= t) i++;
  const a = keys[i], b = keys[i + 1], p = keys[Math.max(0, i - 1)], q = keys[Math.min(n - 1, i + 2)];
  const h = b[0] - a[0], u = clamp((t - a[0]) / h, 0, 1), u2 = u * u, u3 = u2 * u;
  return a.slice(1).map((x, j) => {
    const y = b[j + 1], m0 = (y - p[j + 1]) / (b[0] - p[0]), m1 = (q[j + 1] - x) / (q[0] - a[0]);
    return (2 * u3 - 3 * u2 + 1) * x + (u3 - 2 * u2 + u) * h * m0 + (-2 * u3 + 3 * u2) * y + (u3 - u2) * h * m1;
  });
}

const renderer = new THREE.WebGLRenderer({antialias: false, preserveDrawingBuffer: true});
renderer.setPixelRatio(1); renderer.setSize(W, H); renderer.domElement.id = 'gl';
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
document.body.appendChild(renderer.domElement);
const comp = document.createElement('canvas'); comp.width = W; comp.height = H; document.body.appendChild(comp);
const g2 = comp.getContext('2d');
await Promise.all([500, 600, 700, 800].map(w => document.fonts.load(`${w} 40px Pretendard`, '가A1')));
const FONT = 'Pretendard, sans-serif';

const A = makeMorph(), B = makeTransition(), C = makeInteraction();
const venue = await makeVenue(renderer, 'assets/p2_woman_casual.gltf');
const FD = Q.has('fdtex') ? makeFDTex(renderer, Q.get('fdtex'), +(Q.get('fdgain') || 1)) : null;
let curN = 0;
// 위에서 내리는 부드러운 빛 + 그림자: 가구가 바닥·벽에 붙어 보이게 (접지 그림자)
const sky = sc => { const l = new THREE.DirectionalLight(0xffffff, 1.0); l.position.set(0.5, 9, 3.2); l.target.position.set(0, 0, 2); sc.add(l, l.target);
  l.castShadow = true; l.shadow.mapSize.set(2048, 2048); Object.assign(l.shadow.camera, {left: -3.4, right: 3.4, top: 3.4, bottom: -3.4, near: 1, far: 12}); l.shadow.bias = -0.0006; l.shadow.radius = 9; return l; };
sky(A.scene1); sky(A.scene2); const skyB = sky(B.scene);
{ // 장면 1·2는 움직이지 않으므로 그림자는 한 번만
  const rt = new THREE.WebGLRenderTarget(16, 16), c = new THREE.PerspectiveCamera();
  for (const s of [A.scene1, A.scene2]) { renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.render(s, c); }
  renderer.setRenderTarget(null); rt.dispose();
}
const drawWorld = id => FD && id === 'A' ? FD.draw() : (cam, rt, first) => {
  renderer.setRenderTarget(rt);
  if (id === 'A') { renderer.setClearColor(0x0b0b0e, 1); renderer.render(A.scene1, cam); renderer.autoClear = false; renderer.render(A.scene2, cam); renderer.autoClear = true; }
  else if (id === 'B') { if (first) renderer.shadowMap.needsUpdate = true; renderer.render(B.scene, cam); }
  else C.renderTo(renderer, cam, rt);
};
const viewCam = new THREE.PerspectiveCamera(50, W / H, 0.05, 200);
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType, samples: 4}));
composer.addPass(new RenderPass(venue.scene, viewCam));
const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.4, 0.5, 0.9); composer.addPass(bloom);
composer.addPass(new OutputPass());
// 렌즈 느낌: 주변 감광, 가장자리 색 번짐, 필름 입자
const lens = new ShaderPass({uniforms: {tDiffuse: {value: null}, uT: {value: 0}},
  vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uT; varying vec2 vUv;
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uT * 37.0) * 43758.5453); }
    void main() { vec2 d = vUv - 0.5; float r2 = dot(d, d); vec2 o = d * r2 * 0.006;
      vec3 c = vec3(texture2D(tDiffuse, vUv - o).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + o).b);
      c *= 1.0 - 0.42 * smoothstep(0.12, 0.62, r2);
      c += (hash(vUv * vec2(1920.0, 1080.0)) - 0.5) * 0.028;
      gl_FragColor = vec4(c, 1.0); }`}); composer.addPass(lens);

// ================= 쇼(관람객 동선 + 장면 상태) =================
const DEF_EYE = V(0, 1.6, 4.5);          // 추적 대상이 없을 때의 고정 시점(입구)
const PG = 0.94, PGC = 1.05;              // 투사 밝기: 장면 1·2 / 초록 장면
const TB_OFF = 13.5;                      // 쇼 시간 T → transition 타임라인 (터치 = T 15.0)
const X0 = 88.5;                            // 퇴장 → 초기화 시작
const MAIN = {
  // 관람객 발 위치 [T, x, z]
  pos: [[0, 0.65, 11.6], [3.2, 0.3, 6.0], [4.6, 0.1, 4.35], [6.2, 0.1, 4.3], [8.6, 0, 2.3], [12.0, 0, 2.25], [14.1, 0.12, 0.66], [15.7, 0.12, 0.66],
    [17.8, 0, 2.7], [22.5, 0, 2.7], [26.5, 0, 2.2], [28.8, 0, 2.2], [33, -0.45, 2.4], [37, 0.45, 2.6], [39.5, 0, 2.6],
    [41.5, 0, 2.2], [44.5, -0.9, 2.9], [47.5, 0.8, 1.5], [49.2, 0, 2.2], [57.6, 0, 2.2], [59.2, -1.6, 1.8], [64.0, -1.6, 1.8], [65.2, 1.6, 1.35], [68.3, 1.6, 1.35], [69.3, 1.3, 1.6],
    [70.5, 1.6, 1.85], [76.6, 1.6, 1.85], [79.6, -1.6, 2.45], [85.8, -1.6, 2.45], [87.4, 0, 2.8], [89, 0, 4.5], [91.5, 0.15, 5.3], [140, 0.15, 5.3]],
  // 바라보는 곳 [T, x, y, z]
  focus: [[0, 0, 1.3, 0], [4.6, 0, 1.4, 0], [12.4, 0, 1.2, 0], [17.5, 0, 1.3, 0], [20, 0, 1.5, -10], [28.8, 0, 1.5, -10],
    [32, -1.0, 1.6, -4], [36, 1.2, 1.5, -5], [39.5, 0, 1.4, -8], [40.5, 0, 0, 1.0], [44.5, -1.6, -0.3, 1.6], [47.5, 0.6, -0.4, 0.2], [50.5, 0, 0, 1.2], [53, 0.9, 0.5, 0.9], [56, -0.9, 0.6, 1.0],
    [58, -1.95, 1.35, 1.7], [64.0, -1.95, 1.4, 1.7], [65.2, 1.95, 1.4, 1.35], [68.2, 1.95, 1.4, 1.35], [68.8, 1.95, 1.35, 1.7], [71.1, 1.95, 1.35, 1.7], [72.5, 0.5, 1.4, -8], [76.3, 0, 1.4, -8],
    [78, -1.95, 1.5, 2.3], [80.2, -1.95, 1.5, 2.3], [81.6, -0.5, 1.4, -8], [86, 0, 1.4, -8], [89, 0, 1.3, 0], [140, 0, 1.3, 0]],
  // 팔 뻗기: t0 시작, tc 닿음, t1 뗌
  reaches: [{t0: 14.2, tc: 15.0, t1: 15.5, target: V(0.05, 1.24, 0.1)}, {t0: 59.4, tc: 59.9, t1: 60.10, target: V(-1.85, 1.375, 1.625)}, {t0: 60.6, tc: 61.1, t1: 61.30, target: V(-1.85, 1.625, 1.875)}, {t0: 61.8, tc: 62.3, t1: 62.50, target: V(-1.85, 1.125, 2.125)}, {t0: 63.0, tc: 63.5, t1: 63.70, target: V(-1.85, 1.375, 1.375)}, {t0: 65.3, tc: 65.8, t1: 66.00, target: V(2.15, 1.375, 1.375)}, {t0: 66.3, tc: 66.8, t1: 67.00, target: V(2.15, 1.625, 1.125)}, {t0: 67.3, tc: 67.8, t1: 68.00, target: V(2.15, 1.125, 1.625)},
    {t0: 70.5, tc: 71.3, t1: 76.1, target: V(1.87, 1.35, 1.7)}, {t0: 79.6, tc: 80.4, t1: 85.2, target: V(-1.87, 1.5, 2.3)}], // 화살표 버튼 누르고 있기
  touches: [{t: 59.9, s: -1, y: 1.375, z: 1.625}, {t: 61.1, s: -1, y: 1.625, z: 1.875}, {t: 62.3, s: -1, y: 1.125, z: 2.125}, {t: 63.5, s: -1, y: 1.375, z: 1.375}, {t: 65.8, s: 1, y: 1.375, z: 1.375}, {t: 66.8, s: 1, y: 1.625, z: 1.125}, {t: 67.8, s: 1, y: 1.125, z: 1.625}],
  cFrom: 27,
  amp: T => ss(27.8, 29.6, T) * (1 - ss(87, 88.5, T)),              // 바닥 구덩이: 초록 공간에 들어서자마자 생기고 계속 따라옴
  objK: T => clamp((T - 28) / 6, 0, 1) * (1 - clamp((T - 82) / 6, 0, 1)), // 떠다니는 물체: 초록 공간 내내
  sink: T => 0.9 * ss(50.15, 52.8, T) * (1 - ss(55.35, 57.2, T)),    // 착지하면 주변 공간이 허리 높이(0.9m)까지 올라옴
  jumps: [{t0: 49.6, t1: 50.15, h: 0.38}, {t0: 54.8, t1: 55.35, h: 0.38}], // 한 번 뛰면 오목, 한 번 더 쿵 뛰면 원래대로                          // 제자리 점프
  inv: T => ss(50.15, 50.45, T) * (1 - ss(55.35, 55.9, T)),          // 착지하면 발밑이 오목해짐 (둘레가 솟음)
  zoff: T => 3.2 * ss(71.3, 76.5, T) - 3.2 * ss(80.4, 85.6, T),     // 화살표 버튼을 누르고 있는 동안 공간이 흐름 (0.6m/s)
  btns: T => [{k: ss(70.0, 70.7, T) * (1 - ss(76.3, 76.9, T)), held: T > 71.3 && T < 76.1}, {k: ss(77, 77.8, T) * (1 - ss(85.4, 86, T)), held: T > 80.4 && T < 85.2}],
  // // 물체가 떠다니는 동안 공간 전체가 뒤로 물러남 (0.55m/s)    // 공간이 다가왔다가(앞으로 가는 착시) 물러남(뒤로 가는 착시)
  state(T) {
    const tB = T - TB_OFF, o = {amp: this.amp(T), objK: this.objK(T), sink: this.sink(T), zoff: this.zoff(T)};
    if (T < 27.5) return {...o, wa: 'B', wb: null, mix: 0, tB};
    if (T < 29) return {...o, wa: 'B', wb: 'C', mix: ss(27.5, 29, T), tB};
    if (T < X0) return {...o, wa: 'C', wb: null, mix: 0};
    // 초기화: 초록 → 되감기(회색 방) → 장면 1
    const tr = T < X0 + 2 ? 18.5 - 6 * ss(X0 + 1, X0 + 2, T) : T < X0 + 10.5 ? 12.5 - 8.5 * (T - X0 - 2) / 8.5 : 4 - 3.6 * ss(X0 + 10.5, X0 + 12, T);
    if (T < X0 + 2.0) return {...o, wa: 'C', wb: 'B', mix: ss(X0, X0 + 2.0, T), tB: tr, reset: true};
    if (T < X0 + 11.8) return {...o, wa: 'B', wb: null, mix: 0, tB: tr, reset: true};
    return {...o, wa: 'B', wb: null, mix: 0, tB: 0.4, reset: true};
  },
};
// 기술 설명용: 장면 1에서 관람객이 좌우·앞뒤로 움직임
const TECH = {
  pos: [[0, 0, 3.3], [3, -1.5, 2.7], [6.5, 1.5, 2.4], [9.5, 0.9, 1.3], [12.5, -1.3, 1.5], [15.5, 0, 3.0], [18.5, -1.3, 2.4], [21.5, -0.6, 1.6], [24.5, 0, 3.2], [99, 0, 3.2]],
  focus: [[0, 0.6, 1.5, -3], [99, 0.6, 1.5, -3]],
  reaches: [], touches: [], cFrom: 1e9, zoff: () => 0,
  state() { return {wa: 'A', wb: null, mix: 0, R: 0, amp: 0, objK: 0}; },
};

// ---------- 시뮬레이션 (순서대로 진행: 걸음 위상, 몸 방향, 바닥 지형) ----------
const sim = {show: null, n: 0, x: 0, z: 0, yaw: PI_(), phase: 0, amp: 0, cx: 0, cz: 0};
function PI_() { return Math.PI; }
const feet2 = new THREE.Vector2();
function simReset(show) {
  const [x, z] = keyAt(show.pos, 0), f = keyAt(show.focus, 0);
  Object.assign(sim, {show, n: 0, x, z, yaw: Math.atan2(f[0] - x, f[2] - z), phase: 0, amp: 0, cx: x, cz: z});
  C.reset();
}
function simStep(T) {
  const show = sim.show, dt = 1 / FPS, [x, z] = keyAt(show.pos, T), f = keyAt(show.focus, T);
  const vx = (x - sim.x) / dt, vz = (z - sim.z) / dt, sp = Math.hypot(vx, vz);
  if (Math.hypot(f[0] - x, f[2] - z) > 0.5) sim.yaw += wrap(Math.atan2(f[0] - x, f[2] - z) - sim.yaw) * Math.min(1, dt * 3.5);
  const fwd = vx * Math.sin(sim.yaw) + vz * Math.cos(sim.yaw);
  sim.amp += (clamp(sp * 0.5, 0, 0.42) - sim.amp) * Math.min(1, dt * 7);
  sim.phase += (fwd < -0.05 ? -1 : 1) * 2 * Math.PI * sp * dt / (4 * 0.8 * Math.sin(Math.max(sim.amp, 0.14)));
  sim.x = x; sim.z = z; sim.cx += (x - sim.cx) * Math.min(1, dt * 2.5); sim.cz += (z - sim.cz) * Math.min(1, dt * 2.5);
  if (T >= show.cFrom) C.step(dt, feet2.set(x, z), show.amp(T), T, show.touches, show.zoff(T), show.inv ? show.inv(T) : 0);
}
function simTo(show, T) {
  const n = Math.round(T * FPS);
  if (sim.show !== show || n < sim.n) simReset(show);
  while (sim.n < n) { sim.n++; simStep(sim.n / FPS); }
}

// ================= 한 프레임 =================
// spec: {show, T, slots?: 'tracked'|'compare', layers: [{type: 'tp'|'fp', ...}], overlay(g)}
const eye = V(), projEye = V(), look = V();
function renderFrame(spec) {
  const {show, T} = spec;
  simTo(show, T);
  const st = show.state(T), f = keyAt(show.focus, T);
  // 관람객 자세
  let reach = null;
  for (const r of show.reaches) { const w = ss(r.t0, r.tc, T) * (1 - ss(r.t1, r.t1 + 0.7, T)); if (w > 0.001 && (!reach || w > reach.w)) reach = {w, target: r.target}; }
  let jump = 0; for (const j of show.jumps || []) { const u = (T - j.t0) / (j.t1 - j.t0); if (u > 0 && u < 1) jump = 4 * j.h * u * (1 - u); }
  let crouch = 0; for (const j of show.jumps || []) crouch = Math.max(crouch, ss(j.t0 - 0.4, j.t0 - 0.08, T) * (1 - ss(j.t0 - 0.06, j.t0 + 0.1, T)), 0.8 * ss(j.t1 - 0.06, j.t1 + 0.08, T) * (1 - ss(j.t1 + 0.1, j.t1 + 0.55, T))); // 도약 전 웅크림 + 착지 충격
  const bob = 0.03 * sim.amp * (1 - Math.cos(2 * sim.phase)) / 2 - jump + 0.2 * crouch;
  eye.set(sim.x + Math.sin(sim.yaw) * 0.07, venue.person.eyeH - bob, sim.z + Math.cos(sim.yaw) * 0.07);
  look.set(...f);
  const hd = Math.hypot(look.x - eye.x, look.z - eye.z);
  const headYaw = hd > 0.3 ? clamp(wrap(Math.atan2(look.x - eye.x, look.z - eye.z) - sim.yaw), -1, 1) : 0;
  const headPitch = clamp(Math.atan2(eye.y - look.y, Math.max(hd, 0.3)), -0.4, 0.85);
  venue.person.update({x: sim.x, z: sim.z, yaw: sim.yaw, phase: sim.phase, amp: sim.amp, t: T, reach, headYaw, headPitch, jump, crouch});
  venue.uFeet.value.set(sim.x, 0, sim.z);
  if (spec.clean !== 'fp' && (spec.clean !== 'surf' || Q.has('shadow'))) venue.castShadows(); lens.uniforms.uT.value = T; lens.enabled = spec.clean !== 'surf';
  // 투사: 구역 밖이면 입구 고정 시점, 들어오면 추적된 눈
  projEye.copy(DEF_EYE).lerp(eye, 1 - ss(4.3, 5.3, sim.z));
  if (Q.has('eyes')) { post('/log', `EYE ${curN} 0 ${projEye.x.toFixed(5)} ${projEye.y.toFixed(5)} ${projEye.z.toFixed(5)}`); if (spec.compare) post('/log', `EYE ${curN} 1 ${spec.compare.x} ${spec.compare.y} ${spec.compare.z}`); }
  const prep = (id, e) => { if (id === 'A') { A.uC.value.set(sim.x, sim.z); A.uR.value = st.R; } else if (id === 'B') { B.setReset(!!st.reset); B.update(st.tB); skyB.intensity = 1.0 * (1 - ss(8.2, 10, st.tB)); } else { C.setBtns(show.btns ? show.btns(T) : [], T); C.draw(e, T, st.objK, feet2.set(sim.x, sim.z), st.sink || 0, st.zoff || 0); } };
  const gain = id => id === 'A' ? 1.16 * PG : id === 'B' ? B.exposure() * PG : PGC;
  let ga, gb = 1;
  if (spec.compare) { // 슬롯 0 = 추적, 슬롯 1 = 고정 시점 (같은 장면)
    prep(st.wa, projEye); ga = gb = gain(st.wa);
    venue.project(0, projEye, drawWorld(st.wa)); venue.project(1, spec.compare, drawWorld(st.wa));
  } else {
    prep(st.wa, projEye); ga = gain(st.wa); venue.project(0, projEye, drawWorld(st.wa));
    if (st.wb) { prep(st.wb, projEye); gb = gain(st.wb); venue.project(1, projEye, drawWorld(st.wb)); }
  }
  g2.fillStyle = '#000'; g2.fillRect(0, 0, W, H);
  const ctx = {T, st, eye, look, sim};
  for (const L of spec.layers(ctx)) {
    const mix = L.mix ?? (spec.compare ? 0 : st.mix);
    venue.spill(mix, ga, gb);
    if (L.type === 'fp') { viewCam.position.copy(eye); viewCam.lookAt(look); viewCam.fov = L.fov || 78; }
    else { viewCam.position.set(...L.p); viewCam.lookAt(...L.l); viewCam.fov = L.fov || 50; }
    viewCam.near = L.near || 0.05; viewCam.updateProjectionMatrix();
    venue.setView({mix, a: ga, b: gb, showPerson: L.person ?? (L.type !== 'fp'), beam: L.beam ?? (L.type === 'fp' ? 0 : 0.1), track: L.track || 0, hardware: (L.hardware ?? true) && !Q.has('nohw')});
    composer.render();
    const [x, y, w, h] = L.rect || [0, 0, W, H], ar = w / h;
    const sw = ar < W / H ? H * ar : W, sh = ar < W / H ? H : W / ar;
    g2.save(); g2.globalAlpha = L.alpha ?? 1;
    if (L.round) { g2.beginPath(); g2.roundRect(x, y, w, h, L.round); g2.clip(); }
    g2.drawImage(renderer.domElement, (W - sw) / 2, (H - sh) / 2, sw, sh, x, y, w, h);
    g2.restore();
    if (L.round) { g2.save(); g2.globalAlpha = L.alpha ?? 1; g2.strokeStyle = '#fff'; g2.lineWidth = 2; g2.beginPath(); g2.roundRect(x, y, w, h, L.round); g2.stroke(); g2.restore(); }
  }
  spec.overlay?.(ctx);
}

// ================= 글자 =================
const NOTEXT = Q.has('notext');
function txt(s, x, y, size, {align = 'center', weight = 600, alpha = 1, color = '255,255,255', box = false, ls = 0} = {}) {
  if (NOTEXT) return;
  if (alpha <= 0.003) return;
  g2.save();
  g2.font = `${weight >= 700 ? 700 : 600} ${size}px ${FONT}`; g2.textAlign = align; g2.textBaseline = 'middle'; g2.letterSpacing = ls + 'px';
  const lines = s.split('\n'), lh = size * 1.38;
  lines.forEach((ln, i) => {
    const yy = y + (i - (lines.length - 1) / 2) * lh;
    if (box) {
      const w = g2.measureText(ln).width + size * 1.3, h = size * 1.75, bx = align === 'center' ? x - w / 2 : align === 'left' ? x - size * 0.65 : x - w + size * 0.65;
      g2.fillStyle = `rgba(13,27,42,${0.94 * alpha})`; g2.beginPath(); g2.roundRect(bx, yy - h / 2, w, h, 4); g2.fill();   // 또렷하게: 거의 불투명한 블루블랙 상자 + 흰 글자
    } else { g2.shadowColor = `rgba(0,0,0,${0.8 * alpha})`; g2.shadowBlur = size * 0.35; }
    g2.fillStyle = `rgba(${color},${alpha})`; g2.fillText(ln, x, yy);
  });
  g2.restore();
}
const fade = (t, a, b, f = 0.45) => Math.min(ss(a, a + f, t), 1 - ss(b - f, b, t));
const caption = (s, alpha) => txt(s, W / 2, H - 92 - (s.includes('\n') ? 22 : 0), 38, {alpha, box: true, weight: 600});
function captions(list, t) { for (const [a, b, s] of list) caption(s, fade(t, a, b)); }
function dim(k) { if (k > 0.003) { g2.fillStyle = `rgba(0,0,0,${k})`; g2.fillRect(0, 0, W, H); } }
function titleCard(k, sub = '보이는 대로 믿나?') {
  txt('Flat Depth', W / 2, H / 2 - 56, 132, {weight: 800, alpha: k, ls: 2});
  txt('플랫 뎁스', W / 2, H / 2 + 50, 40, {weight: 500, alpha: k * 0.9, ls: 14});
  txt(sub, W / 2, H / 2 + 128, 34, {weight: 500, alpha: k * 0.8});
}
// 3D 지점에 붙는 라벨 (선 + 글자)
const pv = V();
function label3(s, p, cam, alpha, dx = 0, dy = -70, align = 'center') {
  if (NOTEXT) return;
  pv.copy(p).project(cam); if (pv.z > 1 || alpha <= 0.003) return;
  const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H;
  g2.save(); g2.fillStyle = `rgba(255,255,255,${alpha})`;
  for (const [c, w] of [['13,27,42', 5], ['255,255,255', 2]]) { g2.strokeStyle = `rgba(${c},${alpha})`; g2.lineWidth = w; g2.beginPath(); g2.moveTo(x, y); g2.lineTo(x + dx, y + dy + (dy < 0 ? 22 : -22)); g2.stroke(); g2.beginPath(); g2.arc(x, y, 6, 0, 7); g2.stroke(); }
  g2.beginPath(); g2.arc(x, y, 5, 0, 7); g2.fill(); g2.restore();
  txt(s, x + dx, y + dy, 27, {alpha, box: true, align, weight: 600});
}

// ================= 영상 1: 원테이크 =================
// 카메라 키 [T, 위치(관람객 기준 x, 높이, z), 바라보는 곳(관람객 기준 x, 높이, z), 화각]
const CAM1 = [
  [0, 1.2, 3.6, 1.5, -0.5, 1.2, -9, 50], [4.8, 0.85, 1.95, 2.27, -0.1, 1.35, -4.33, 50], [6.6, 0.8, 1.9, 2.1, -0.1, 1.35, -4.3, 50],
  [9.0, 1.6, 2.5, 2.95, 0, 0.9, -1.25, 46], [11.5, 1.6, 2.5, 2.95, 0, 0.9, -1.25, 46], [14.6, 1.03, 1.6, 1.59, -0.17, 1.25, -0.56, 46], [15.6, 1.05, 1.62, 1.7, -0.17, 1.25, -0.56, 46],
  [18.2, 0.5, 2.1, 4.5, 0, 1.45, -2.7, 44], [23, -0.9, 2.9, 4.9, 0, 1.3, -2.7, 44], [27.5, 1.3, 2.2, 3.4, -0.6, 1.3, -1.4, 46],
  [30, 0.9, 2.0, 2.2, 0, 1.4, -8, 62], [34, -0.9, 2.0, 2.3, 0, 1.4, -8, 62], [38, 1.3, 1.8, 1.6, -0.5, 1.3, -3, 58],
  [42.2, 0.7, 3.3, 1.7, 0, 0, -0.9, 62], [47.5, -1.3, 3.2, 2.2, -0.6, 0, -0.5, 62], [51.5, 1.6, 2.4, 2.4, 0, 0.3, -0.4, 58], [56, -1.4, 2.2, 2.6, 0, 0.3, -0.4, 58],
  [59.9, 1.05, 1.7, 1.35, -1.0, 1.35, -0.1, 55], [63.8, 1.1, 1.72, 1.4, -1.0, 1.35, -0.1, 55], [65.8, -1.05, 1.7, 1.4, 1.0, 1.35, -0.1, 55], [68, -1.1, 1.72, 1.45, 1.0, 1.35, -0.1, 55],
  [71.5, -1.5, 1.8, 2.0, 0.5, 1.3, -3, 60], [76, -1.5, 1.8, 2.0, 0.5, 1.3, -3, 60], [80.5, 1.5, 1.8, 2.0, -0.5, 1.3, -3, 60], [85, 1.5, 1.8, 2.0, -0.5, 1.3, -3, 60], [87, 0.9, 2.0, 2.4, 0, 1.4, -6, 56],
  [89.5, 1.5, 2.3, 4.1, 0, 1.4, -4.0, 46], [99, 1.6, 2.8, 4.9, -0.15, 1.4, -4.6, 46], [104, 1.85, 3.6, 7.4, -0.15, 1.5, -4.5, 46],
];
const CAP1 = [
  [0.6, 4.4, '국립중앙과학관 특별전 · 프로젝션 맵핑 「Flat Depth」\n벽 3면과 바닥에 프로젝터 4대로 투사합니다'],
  [4.8, 7.2, '입구에서 보면, 벽 너머로 이어지는 평범한 방'],
  [11.7, 15.8, 'TOUCH ME — 벽을 터치하면'],
  [16.2, 19.2, '방이 박스로 조각나 소실점으로 빨려 들어가고'],
  [19.6, 27.2, '먼 곳부터 차례로, 선으로 이루어진 공간이 됩니다'],
  [29.6, 38.6, '벽 터치 — 블록 물결과 빛의 고리가 퍼집니다'],
  [39.8, 47.6, '바닥 — 발밑만 남기고 꺼지는 지형이 관람객을 따라옵니다'],
  [48.6, 56.6, '바닥이 다시 맞춰졌다가, 발밑이 통째로 내려앉습니다'],
  [57.6, 64.8, '가만히 서 있어도 공간이 천천히 흘러, 앞으로 또는 뒤로 가는 듯한 착시가 생깁니다'],
  [65.4, 76, '도형과 가구가 벽을 뚫고 떠다닙니다'],
  [77, 86.5, '머리 위치를 추적해, 체험자의 눈에만 맞는 원근을 투사합니다\n옆에서 보면 벽과 바닥 위의 평평한 그림입니다'],
  [88.7, 104.7, '밖으로 나오면 되감기듯 처음의 방으로 돌아옵니다'],
];
const DUR1 = 104;
function v1(t) {
  t = t < 9 ? t : t + 2.5; // 쇼 시간 9~11.5(정지)는 건너뜀
  return {show: MAIN, T: t,
    layers: ({T, sim}) => {
      const c = crAt(CAM1, T), sw = 0.012;
      const L = [{type: 'tp', p: [sim.cx + c[0] + sw * Math.sin(T * 0.9), c[1] + sw * Math.sin(T * 1.3 + 1), sim.cz + c[2] + sw * Math.sin(T * 0.7 + 2)], l: [sim.cx + c[3], c[4], sim.cz + c[5]], fov: c[6], beam: 0.08 + 0.45 * (1 - ss(2.5, 6, T)) + 0.4 * ss(97, 102, T)}];
      const pa = fade(T, 4.6, 100.5, 0.8);
      if (pa > 0.003) L.push({type: 'fp', rect: [W - 48 - 496, 48, 496, 279], round: 14, alpha: pa, fov: 80});
      return L;
    },
    overlay: ({T}) => {
      txt('체험자 시점', W - 48 - 248, 48 + 279 + 30, 25, {alpha: fade(T, 4.6, 100.5, 0.8), weight: 600, box: true});
      // captions(CAP1, T); // 자막 끔 (다시 켜려면 주석 해제)
      // 제목 화면도 끔 (자막 전체 삭제)
      dim(1 - ss(0, 0.8, T)); dim(ss(DUR1 - 0.7, DUR1, T));
    }};
}


// ================= 영상 2: 컷 편집 + 자막 =================
const PIP = {type: 'fp', rect: [W - 48 - 496, 48, 496, 279], round: 14, fov: 80};
const mv = (a, b, u) => a.map((x, i) => x + (b[i] - x) * u);
// 고정 좌표 카메라 이동 / 관람객을 따라가는 카메라 이동
const tp = (p0, p1, l0, l1, fov, extra = {}) => (ctx, u) => ({type: 'tp', p: mv(p0, p1, u), l: mv(l0, l1, u), fov, ...extra});
const fol = (p0, p1, l0, l1, fov, extra = {}) => ({sim}, u) => { const o = [sim.cx, 0, sim.cz]; return {type: 'tp', p: mv(p0, p1, u).map((x, i) => x + o[i]), l: mv(l0, l1, u).map((x, i) => x + o[i]), fov, ...extra}; };
const HALF_L = [0, 0, W / 2, H], HALF_R = [W / 2, 0, W / 2, H];
const paneLabel = (s, right, alpha = 1, sub) => { const o = {align: right ? 'right' : 'left', box: true, alpha}, x = right ? W - 44 : 44; txt(s, x, 206, 34, {...o, weight: 700}); if (sub) txt(sub, x, 260, 24, {...o, weight: 600}); };
const divider = () => { g2.fillStyle = '#0d1b2a'; g2.fillRect(W / 2 - 2, 0, 4, H); };
const pipLabel = (a = 1) => txt('체험자 시점', W - 48 - 248, 48 + 279 + 30, 25, {alpha: a, weight: 600, box: true});
const H1 = '01  주요 활용 기술', H2 = '02  유저 시나리오';
const SHOTS = [
  {d: 3.4, show: MAIN, T0: 0.8, rate: 0.5, title: true,
    layers: (c, u) => [tp([4.6, 3.9, 12.4], [4.2, 3.7, 11.8], [0.2, 1.5, 1.5], [0.2, 1.5, 1.5], 44, {beam: 0.6})(c, u)]},
  {d: 7, show: TECH, T0: 0, head: H1, step: '투사 공간과 장비', cap: '모서리 공간의 벽 3면과 바닥에, 프로젝터 4대로 하나의 가상 공간을 투사합니다',
    layers: (c, u) => [tp([4.4, 3.2, 10.4], [3.7, 3.0, 9.7], [0, 2.7, 1.2], [0, 2.7, 1.2], 50, {beam: 0.9, track: ss(0.45, 0.6, u)})(c, u)],
    over: (c, u) => { const a = venue.anchors, k = (i) => ss(0.1 + i * 0.13, 0.2 + i * 0.13, u) * (1 - ss(0.93, 1, u));
      label3('투사면: 벽 3면 + 바닥 (정면 3.9m · 좌우 4.0m · 높이 2.75m)', a.left, viewCam, k(0), -40, -64); label3('단초점 프로젝터 4대', a.proj, viewCam, k(1), 230, -40);
      label3('깊이 카메라: 머리 위치 추적', a.depth, viewCam, k(2), 250, 84); label3('2D 라이다: 벽 터치 감지', a.lidar, viewCam, k(3), -210, 96); }},
  {d: 10.5, show: TECH, T0: 6.5, head: H1, step: '헤드트래킹', compare: V(0, 1.6, 3.3), caps: [[0, 5.2, '그림이 고정되어 있으면, 움직일 때 벽에 붙은 평면 그림처럼 보입니다'], [5.2, 10.5, '머리 위치에 맞춰 다시 그리면, 창 너머 공간이 실제처럼 따라 움직입니다']],
    layers: () => [{type: 'fp', rect: HALF_L, mix: 1, fov: 94}, {type: 'fp', rect: HALF_R, mix: 0, fov: 94}, {type: 'tp', p: [0, 8.2, 2.9], l: [0, 0, 2.1], fov: 38, rect: [W / 2 - 200, 40, 400, 225], round: 12, mix: 0, track: 0, beam: 0, hardware: false}],
    over: () => { divider(); paneLabel('헤드트래킹 OFF', false, 1, '그림이 고정됨'); paneLabel('헤드트래킹 ON', true, 1, '눈 위치에 맞춰 다시 그림'); txt('위에서 본 관람객 위치', W / 2, 40 + 225 + 28, 23, {box: true, weight: 600}); }},
  {d: 5, show: TECH, T0: 17, head: H1, step: '1인칭과 3인칭', cap: '같은 순간. 체험자의 눈에는 깊이 있는 공간으로 보이지만',
    layers: (c, u) => [{type: 'fp', rect: HALF_L, fov: 90}, tp([1.95, 2.2, 3.9], [1.95, 2.2, 3.6], [-0.9, 1.0, 1.0], [-0.9, 1.0, 1.0], 62, {rect: HALF_R, track: 1})(c, u)],
    over: () => { divider(); paneLabel('체험자의 눈 · 1인칭', false); paneLabel('옆에서 본 실제 공간 · 3인칭', true); }},
  {d: 5.5, show: MAIN, T0: 67.5, head: H1, step: '1인칭과 3인칭', cap: '옆에서 보면 벽과 바닥에 늘어난 평면 그림입니다. 착시는 추적되는 한 사람의 눈에만 맞습니다',
    layers: (c, u) => [{type: 'fp', rect: HALF_L, fov: 90}, tp([2.0, 2.1, 3.85], [2.0, 2.1, 3.6], [-0.9, 1.1, 0.8], [-0.9, 1.1, 0.8], 62, {rect: HALF_R, track: 1})(c, u)],
    over: () => { divider(); paneLabel('체험자의 눈 · 1인칭', false); paneLabel('옆에서 본 실제 공간 · 3인칭', true); }},
  {d: 3.4, show: MAIN, T0: 3.5, head: H2, n: 1, step: '입구', cap: '입구에 서면, 벽 너머로 이어지는 평범한 방처럼 보입니다',
    layers: (c, u) => [fol([0.9, 1.95, 2.7], [0.7, 1.88, 2.1], [-0.1, 1.35, -4.3], [-0.1, 1.35, -4.3], 50)(c, u)]},
  {d: 2.8, show: MAIN, T0: 7.0, head: H2, n: 2, step: '다가가기', cap: '작품 안으로 걸어 들어갑니다',
    layers: (c, u) => [tp([1.95, 1.35, 4.5], [1.95, 1.45, 3.7], [-0.6, 0.9, 3.6], [-0.6, 0.9, 2.8], 58)(c, u)]},
  {d: 4.6, show: MAIN, T0: 9.0, head: H2, n: 3, step: '색이 빠지는 공간', cap: '다가설수록 발밑에서부터 색이 빠지고, 격자가 드러납니다', pip: true,
    layers: (c, u) => [tp([1.7, 3.5, 6.3], [1.3, 3.3, 6.0], [0, 0.5, 2.0], [0, 0.6, 1.6], 46)(c, u), PIP]},
  {d: 3.0, show: MAIN, T0: 13.6, head: H2, n: 4, step: 'TOUCH ME', cap: '반짝이는 TOUCH ME를 터치하면',
    layers: (c, u) => [tp([1.8, 1.5, 1.8], [1.65, 1.5, 1.55], [-0.2, 1.25, 0], [-0.2, 1.25, 0], 52)(c, u)]},
  {d: 3.2, show: MAIN, T0: 16.6, head: H2, n: 5, step: '분해', cap: '공간이 조각나 소실점으로 빨려 들어가고',
    layers: (c, u) => [tp([0.5, 2.1, 7.2], [0.3, 2.0, 6.6], [0, 1.45, 0], [0, 1.45, 0], 44)(c, u)]},
  {d: 3.6, show: MAIN, T0: 19.8, head: H2, n: 5, step: '분해', cap: '먼 곳부터 차례로, 선으로 이루어진 공간이 됩니다', fpFull: true,
    layers: () => [{type: 'fp', fov: 76}]},
  {d: 3.2, show: MAIN, T0: 23.4, head: H2, n: 5, step: '분해', cap: '먼 곳부터 차례로, 선으로 이루어진 공간이 됩니다',
    layers: (c, u) => [tp([-0.7, 2.7, 7.4], [-1.0, 2.9, 7.0], [0, 1.3, 0], [0, 1.3, 0], 44)(c, u)]},
  {d: 4.8, show: MAIN, T0: 30.5, head: H2, n: 6, step: '벽 터치', cap: '벽을 터치하면 블록 물결과 빛의 고리가 퍼집니다', pip: true,
    layers: (c, u) => [fol([2.0, 1.9, 0.75], [1.75, 1.95, 0.85], [-0.65, 1.3, -0.25], [-1.1, 1.3, -0.35], 58)(c, u), PIP]},
  {d: 6, show: MAIN, T0: 40.6, head: H2, n: 7, step: '바닥', cap: '바닥은 발밑만 남기고 꺼지며, 관람객을 따라옵니다', pip: true,
    layers: (c, u) => [tp([0.9, 3.6, 4.7], [-0.9, 3.4, 4.6], [0, 0, 1.5], [0, 0, 1.5], 56)(c, u), PIP]},
  {d: 3.2, show: MAIN, T0: 66.1, head: H2, n: 8, step: '떠다니는 도형', cap: '벽을 뚫고 나온 도형들이 공간을 떠다닙니다',
    layers: (c, u) => [fol([0.3, 1.78, 1.05], [0.34, 1.8, 1.1], [0.15, 1.45, -10.5], [0.1, 1.45, -10.5], 62)(c, u)]},
  {d: 3.2, show: MAIN, T0: 69.3, head: H2, n: 8, step: '떠다니는 도형', cap: '벽을 뚫고 나온 도형들이 공간을 떠다닙니다', fpFull: true,
    layers: () => [{type: 'fp', fov: 76}]},
  {d: 9.5, show: MAIN, T0: 87.9, rate: 16.8 / 9.5, head: H2, n: 9, step: '퇴장과 초기화', cap: '밖으로 나오면, 되감기듯 처음의 방으로 돌아옵니다',
    layers: (c, u) => [tp([1.5, 2.3, 8.4], [2.0, 2.6, 9.2], [0, 1.4, 0.5], [0, 1.4, 0.5], 46, {beam: 0.1 + 0.4 * ss(0.7, 1, u)})(c, u)]},
  {d: 3.8, show: MAIN, T0: 105.1, rate: 0.5, end: true,
    layers: (c, u) => [tp([2.0, 2.6, 9.2], [2.3, 2.8, 9.7], [0, 1.4, 0.5], [0, 1.4, 0.5], 46, {beam: 0.5})(c, u)]},
];
{ let s = 0; for (const sh of SHOTS) { sh.s = s; s += sh.d; } }
const DUR2 = SHOTS.at(-1).s + SHOTS.at(-1).d;
function cut(SHOTS, t) {
  let i = SHOTS.length - 1; while (i > 0 && SHOTS[i].s > t) i--;
  const sh = SHOTS[i], ts = t - sh.s, u = ts / sh.d, prev = SHOTS[i - 1], next = SHOTS[i + 1];
  return {show: sh.show, T: sh.T0 + (sh.rate || 1) * ts, compare: sh.compare,
    layers: ctx => sh.layers(ctx, u),
    overlay: ctx => {
      sh.over?.(ctx, u);
      if (sh.pip) pipLabel();
      if (sh.fpFull) txt('체험자 시점', W - 150, 76, 30, {box: true, weight: 700});
      if (sh.head) { // 왼쪽 위: 장 제목 + 단계
        const a = prev?.head === sh.head ? 1 : ss(0, 0.4, ts);
        txt(sh.head, 60, 58, 24, {align: 'left', weight: 600, alpha: a, box: true});
        const sa = prev?.step === sh.step ? 1 : ss(0, 0.35, ts);
        if (sh.n) { g2.save(); g2.globalAlpha = sa; g2.fillStyle = 'rgb(255,210,122)'; g2.beginPath(); g2.arc(68, 106, 24, 0, 7); g2.fill(); g2.restore(); txt(String(sh.n), 68, 108, 32, {weight: 800, alpha: sa, color: '20,20,22'}); }
        txt(sh.step, sh.n ? 122 : 68, 118, 38, {align: 'left', weight: 700, alpha: sa, box: true});
      }
      const fi = prev?.cap === sh.cap ? 1 : ss(0.05, 0.4, ts), fo = next?.cap === sh.cap ? 1 : 1 - ss(sh.d - 0.3, sh.d - 0.02, ts);
      if (sh.cap) caption(sh.cap, Math.min(fi, fo));
      if (sh.caps) for (const [a, b, s] of sh.caps) caption(s, fade(ts, a, b, 0.35));
      if (sh.title) { dim(0.5); titleCard(fade(ts, 0.2, sh.d, 0.5), '헤드트래킹 프로젝션 맵핑 · 작품 데모'); dim(1 - ss(0, 0.6, ts)); }
      if (sh.end) { const k = ss(0.3, 1.5, ts); dim(0.72 * k); titleCard(k); dim(ss(sh.d - 0.7, sh.d, ts)); }
    }};
}
const v2 = t => cut(SHOTS, t);
const SV = (p, l, h, rect) => ({type: 'tp', p, l, fov: THREE.MathUtils.radToDeg(2 * Math.atan(h / 2 / 150)), rect, person: false, hardware: false, beam: 0, near: 148});
const SURF_VIEW = [SV([148.05, 1.375, 2], [-1.95, 1.375, 2], 2.75, [43, 10, 587, 440]), SV([0, 1.375, 150], [0, 1.375, 0], 2.75, [630, 10, 660, 440]),
  SV([-148.05, 1.375, 2], [1.95, 1.375, 2], 2.75, [1290, 10, 587, 440]), SV([0, 150, 2.001], [0, 0, 2], 4, [630, 450, 660, 587])];

// ================= 영상 3: 기술 데모 — 헤드트래킹 =================
const TECHG = {pos: [[0, 0, 2.6], [4, -1.2, 2.2], [8, 1.2, 2.0], [12, 0, 2.8], [16, -1.0, 2.4], [20, 1.0, 2.2], [24, 0, 2.6], [99, 0, 2.6]], focus: [[0, 0, 1.4, -8], [99, 0, 1.4, -8]],
  reaches: [], touches: [], cFrom: 0, zoff: () => 0, amp: () => 1, state() { return {wa: 'C', wb: null, mix: 0, amp: 1, objK: 1}; }};
const HT = '기술 데모  ·  헤드트래킹 프로젝션 맵핑';
const SC = 0.62, SX = 36, SY = 196; // 펼친 프로젝터 출력의 배치
const SURF_S = SURF_VIEW.map(L => ({...L, rect: [SX + L.rect[0] * SC, SY + L.rect[1] * SC, L.rect[2] * SC, L.rect[3] * SC]}));
const tag = (s, x, y, a = 1) => txt(s, x, y, 22, {box: true, weight: 700, alpha: a});
const bullets = (list, ts) => list.forEach((s, i) => txt(s, 110, 330 + i * 84, 40, {align: 'left', box: true, weight: 600, alpha: ss(0.4 + i * 0.7, 0.9 + i * 0.7, ts)}));
const SHOTS3 = [
  {d: 6, show: TECH, T0: 0, head: HT, step: '1  머리 위치 추적', cap: '천장의 깊이 카메라가 관람객의 머리(눈) 위치를 실시간으로 추적합니다',
    layers: (c, u) => [tp([0.2, 2.5, 11.4], [0.1, 2.4, 10.2], [0, 2.7, 1.2], [0, 2.7, 1.2], 50, {beam: 0.9, track: ss(0.15, 0.3, u)})(c, u)],
    over: (c, u) => { const a = venue.anchors, k = i => ss(0.12 + i * 0.14, 0.22 + i * 0.14, u) * (1 - ss(0.93, 1, u));
      label3('깊이 카메라 · 머리 위치 추적', a.depth, viewCam, k(0), 260, 70); label3('단초점 프로젝터 4대 · 벽 3면 + 바닥', a.proj, viewCam, k(1), 250, -46);
      label3('2D 라이다 · 벽 터치 감지', a.lidar, viewCam, k(2), -230, 90); label3('투사면 · 정면 3.9 m · 좌우 4.0 m · 높이 2.75 m', a.left, viewCam, k(3), -60, -66); }},
  {d: 6, show: TECH, T0: 6, head: HT, step: '1  머리 위치 추적', cap: '추적된 눈 위치가 매 프레임 가상 카메라의 위치가 됩니다',
    layers: () => [{type: 'tp', p: [0, 9.2, 2.45], l: [0, 0, 2.2], fov: 36, track: 1, beam: 0, hardware: false}],
    over: ({eye}) => { pv.copy(eye).project(viewCam); const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H;
      txt(`눈 위치   x ${eye.x.toFixed(2)}   y ${eye.y.toFixed(2)}   z ${eye.z.toFixed(2)}  m`, x + 60, y - 70, 30, {align: 'left', box: true, weight: 700}); txt('위에서 본 투사 구역', W / 2, 200, 26, {box: true}); }},
  {d: 9, show: TECH, T0: 12, head: HT, step: '2  면별 off-axis 렌더', cap: '그 눈에서 본 가상 공간을 면마다 따로 계산해, 프로젝터 4대가 각 면에 투사합니다',
    layers: (c, u) => [...SURF_S, fol([2.0, 2.6, 4.6], [2.0, 2.6, 4.6], [-0.6, 1.0, -1.6], [-0.6, 1.0, -1.6], 60, {rect: [1262, 250, 620, 470], round: 14, track: 1})(c, u)],
    over: () => { const r = SURF_S.map(L => L.rect); ['P2 · 왼쪽 벽', 'P1 · 정면 벽', 'P3 · 오른쪽 벽', 'P4 · 바닥'].forEach((s, i) => tag(s, r[i][0] + r[i][2] / 2, r[i][1] + (i === 3 ? r[i][3] + 26 : -22)));
      txt('프로젝터가 내보내는 그림 (실시간)', SX + 200, SY + 560, 26, {weight: 700, box: true}); txt('실제 공간', 1262 + 310, 222, 26, {box: true, weight: 700}); }},
  {d: 11, show: TECH, T0: 6.5, head: HT, step: '3  헤드트래킹 OFF / ON', compare: V(0, 1.6, 3.3), caps: [[0, 5.4, '그림이 고정되어 있으면, 움직일 때 벽에 붙은 평면 그림으로 보입니다'], [5.4, 11, '눈 위치에 맞춰 다시 그리면, 가구와 창 너머 공간이 실제처럼 제자리에 있습니다']],
    layers: () => [{type: 'fp', rect: HALF_L, mix: 1, fov: 94}, {type: 'fp', rect: HALF_R, mix: 0, fov: 94}, {type: 'tp', p: [0, 8.2, 2.9], l: [0, 0, 2.1], fov: 38, rect: [W / 2 - 200, 150, 400, 225], round: 12, mix: 0, track: 0, beam: 0, hardware: false}],
    over: () => { divider(); paneLabel('헤드트래킹 OFF', false, 1, '그림이 고정됨'); paneLabel('헤드트래킹 ON', true, 1, '눈 위치에 맞춰 다시 그림'); txt('관람객 위치', W / 2, 150 + 225 + 28, 23, {box: true, weight: 600}); }},
  {d: 7, show: TECH, T0: 17, head: HT, step: '4  한 사람의 눈에만 맞는 착시', cap: '추적되는 눈에는 벽 너머로 이어지는 입체 공간으로 보이고',
    layers: (c, u) => [{type: 'fp', rect: HALF_L, fov: 90}, tp([1.95, 2.2, 5.6], [1.95, 2.2, 5.2], [-0.9, 1.0, 1.0], [-0.9, 1.0, 1.0], 62, {rect: HALF_R, track: 1})(c, u)],
    over: () => { divider(); paneLabel('체험자의 눈 · 1인칭', false); paneLabel('옆에서 본 실제 공간 · 3인칭', true); }},
  {d: 8, show: TECHG, T0: 14, head: HT, step: '4  한 사람의 눈에만 맞는 착시', cap: '옆에서 보면 벽과 바닥에 늘어난 평면 그림입니다 — 보이는 대로 믿나?',
    layers: (c, u) => [{type: 'fp', rect: HALF_L, fov: 90}, tp([1.95, 2.3, 5.6], [1.95, 2.3, 5.2], [-0.9, 0.9, 1.0], [-0.9, 0.9, 1.0], 62, {rect: HALF_R, track: 1})(c, u)],
    over: () => { divider(); paneLabel('체험자의 눈 · 1인칭', false); paneLabel('옆에서 본 실제 공간 · 3인칭', true); }},
  {d: 7, show: MAIN, T0: 88.2, rate: 1.5, head: HT, step: '5  구동 안정성',
    layers: (c, u) => [tp([1.5, 2.6, 9.4], [1.3, 2.5, 8.8], [0, 1.5, 0.5], [0, 1.5, 0.5], 48, {beam: 0.3})(c, u)],
    over: (c, u) => { dim(0.35); bullets(['추적이 끊기면 3초 안에 입구 고정 시점으로 전환', '무인 상태가 10초간 확인되면 처음 화면으로 초기화', '깜빡임은 초당 3회 이하 · 급격한 화면 전환 없음'], u * 7); dim(ss(0.9, 1, u)); }},
];
{ let s = 0; for (const sh of SHOTS3) { sh.s = s; s += sh.d; } }
const DUR3 = SHOTS3.at(-1).s + SHOTS3.at(-1).d;
const SPEC = VID === '3' ? t => cut(SHOTS3, t) : VID === '2' ? v2 : v1, DUR = VID === '3' ? DUR3 : VID === '2' ? DUR2 : DUR1 - 2.5;
if (Q.has('info')) await post('/log', 'DUR ' + DUR + ' shots ' + SHOTS.map(s => s.s.toFixed(1)).join(','));

// ?clean=surf: 프로젝터 4대가 내보내는 그림을 펼친 그림으로 (위: 왼쪽 벽 · 정면 벽 · 오른쪽 벽, 아래: 바닥). 멀리서 좁은 화각으로 찍어 정면도처럼
// ?clean=surf4: 면 하나를 화면 가득(정면 1620×1080, 옆벽 1440×1080, 바닥 1215×1080) — Blender 등에서 투사 텍스처로 쓰는 용도. 순서: 왼쪽·정면·오른쪽·바닥
const SURF_ONE = [SV([148.05, 1.5, 2], [-1.95, 1.5, 2], 3, [240, 0, 1440, 1080]), SV([0, 1.5, 150], [0, 1.5, 0], 3, [150, 0, 1620, 1080]), SV([-148.05, 1.5, 2], [1.95, 1.5, 2], 3, [240, 0, 1440, 1080]), SV([0, 150, 2.001], [0, 0, 2], 4, [352, 0, 1215, 1080])];
// Blender로 내보내기: 관람객(현재 자세를 굳힌 메쉬), 일상 방
const v3 = new THREE.Vector3();
function bake(g) { g.updateMatrixWorld(true); const out = new THREE.Group();
  g.traverse(o => { if (!o.isMesh) return; const src = o.geometry, pos = src.attributes.position, a = new Float32Array(pos.count * 3);
    for (let i = 0; i < pos.count; i++) { o.getVertexPosition(i, v3); v3.applyMatrix4(o.matrixWorld).toArray(a, i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(a, 3)); if (src.index) geo.setIndex(src.index.clone()); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({color: 0x808080})); m.name = o.name; out.add(m); });
  return out; }
function roomForExport(sc) { sc.updateMatrixWorld(true); const out = new THREE.Group(), by = new Map();
  sc.traverse(o => { if (!o.isMesh || o.isSprite || o.material.blending === THREE.AdditiveBlending || o.getWorldPosition(v3).y > 6) return; (by.get(o.material) || by.set(o.material, []).get(o.material)).push(o); });
  let n = 0;
  for (const [m, list] of by) { const basic = m.isMeshBasicMaterial, col = m.color.clone(); col.r = Math.min(1, col.r); col.g = Math.min(1, col.g); col.b = Math.min(1, col.b);
    const mat = new THREE.MeshStandardMaterial({color: basic && !m.map ? 0x000000 : col, roughness: m.roughness ?? 0.8, side: m.side, transparent: m.transparent, emissive: basic && !m.map ? col : (m.emissive || 0x000000), emissiveIntensity: basic ? 1 : (m.emissiveIntensity ?? 1)});
    if (m.map && !m.bumpMap) mat.map = m.map; // 보송한 질감용 노이즈 맵은 뺌 (Blender에서 다시 만듦)
    mat.name = 'mat' + (n++) + (m.bumpMap ? '_fuzz' : '');
    const clean = o => { const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k); return g; };
    if (list.length > 40) { const me = new THREE.Mesh(mergeGeometries(list.map(o => clean(o).toNonIndexed())), mat); me.name = 'blocks' + n; out.add(me); }
    else list.forEach((o, i) => { const me = new THREE.Mesh(clean(o), mat); me.name = 'part' + n + '_' + i; out.add(me); }); }
  return out; }
const sendGLB = async (obj, name) => post('/file?name=' + name, await new GLTFExporter().parseAsync(obj, {binary: true}));
async function shot(t, i, small, one) {
  let spec = SPEC(t); const cl = one === undefined ? Q.get('clean') : 'surf'; // ?clean=fp|tp: 자막·작은 화면 없이 공간만 (fp = 체험자 시점)
  if (cl) { const L = spec.layers; spec = {...spec, clean: cl, overlay: null, layers: one !== undefined ? () => [SURF_ONE[one]] : cl === 'surf' ? () => SURF_VIEW : cl === 'fp' ? () => [{type: 'fp', fov: +(Q.get('fov') || 84)}] : ctx => [L(ctx)[0]]}; }
  curN = Math.round(t * FPS); if (FD) await FD.load(curN, !!spec.compare);
  renderFrame(spec);
  let c = comp;
  if (small) { c = document.createElement('canvas'); c.width = 960; c.height = 540; c.getContext('2d').drawImage(comp, 0, 0, 960, 540); }
  if (RECORD) await post('/frame?i=' + i, await new Promise(r => c.toBlob(r, 'image/jpeg', small ? 0.85 : 0.95)));
}
if (FRAMES && Q.get('clean') === 'surf4') { for (const [i, t] of FRAMES.entries()) { for (let s = 0; s < 4; s++) await shot(t, i * 4 + s, false, s);
    if (Q.has('export')) { await sendGLB(bake(venue.person.g), 'person_' + i + '.glb'); if (!i) { await sendGLB(bake(venue.bystander.g), 'bystander.glb'); await sendGLB(roomForExport(A.scene1), 'room.glb'); } } } }
else if (FRAMES && Q.get('export') === 'floaters') { // 떠다니는 도형·가구를 그 순간의 위치·색으로 내보냄
  renderFrame(SPEC(FRAMES[0])); const g = new THREE.Group();
  C.objs.forEach((o, i) => { o.g.updateMatrixWorld(true); const m = new THREE.Mesh(o.looks[0].geometry.clone().applyMatrix4(o.looks[0].matrixWorld), new THREE.MeshStandardMaterial({vertexColors: true})); m.name = 'floater_' + String(i).padStart(2, '0'); g.add(m); });
  await sendGLB(g, 'floaters.glb'); }
else if (FRAMES) for (const [i, t] of FRAMES.entries()) await shot(t, i, !Q.has('full'));
else if (RECORD) { const f0 = Math.round(+(Q.get('from') || 0) * FPS), f1 = Math.round(+(Q.get('to') || DUR) * FPS); for (let f = f0; f < f1; f++) await shot(f / FPS, f - f0, false); }
else { const t0 = performance.now(); const loop = () => { renderFrame(SPEC(((performance.now() - t0) / 1000) % DUR)); requestAnimationFrame(loop); }; loop(); }
if (RECORD) await post('/done', '');
document.title = 'done';
