// 자동 생성 파일: build_worlds.py 가 morph/transition/interaction.html 에서 만들어요. 직접 고치지 마세요.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// 장면 1(일상) + 장면 2(회색 격자). 발 위치 uC에서 반경 uR 안은 장면 2
export function makeMorph() {
const renderer = {toneMappingExposure: 1};
let S = 2, scene = new THREE.Scene();
let seed = 7;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
const texCache = {};
function gridTex(bg, line, w, rx, ry) {
  const key = bg + line + w;
  texCache[key] ??= canvasTex(256, (g, s) => { g.fillStyle = bg; g.fillRect(0, 0, s, s); g.strokeStyle = line; g.lineWidth = w; g.strokeRect(0, 0, s, s); });
  const t = texCache[key].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t;
}
const noiseTex = (rx, ry) => canvasTex(512, (g, s) => {
  const img = g.createImageData(s, s);
  for (let i = 0; i < s * s; i++) { const v = 205 + Math.random() * 50; img.data.set([v, v, v, 255], i * 4); }
  g.putImageData(img, 0, 0);
}, rx, ry);
const glowTex = (inner, mid) => canvasTex(256, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, inner); gr.addColorStop(0.25, mid); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });

// 장면별 재질: 1 = 색·보송한 질감, 2 = 회색 + 격자(토폴로지), 3 = 검정 + 초록 격자
const lineM = S === 2 ? new THREE.LineBasicMaterial({color: 0x1a1a1a}) : new THREE.LineBasicMaterial({color: new THREE.Color(0.3, 1.6, 0.45), toneMapped: false});
const cyberMat = (rx = 4, ry = 4) => new THREE.MeshStandardMaterial({color: 0x07140a, roughness: 0.55, metalness: 0.2, emissive: 0x2bff5c, emissiveIntensity: 0.28, emissiveMap: gridTex('#000000', '#ffffff', 7, rx, ry)});
const greyMat = (rx = 4, ry = 4) => new THREE.MeshStandardMaterial({color: 0xdcdcdc, roughness: 0.85, map: gridTex('#ffffff', '#4a4a4a', 4, rx, ry)});
function M(hex, {fuzz = true, rep = [4, 4], rough = 0.8, emis = 0, side = THREE.FrontSide} = {}) {
  if (S === 2) return Object.assign(greyMat(rep[0] * 2, rep[1] * 2), {side}); // 토폴로지 격자는 촘촘하게
  if (S === 3) return Object.assign(cyberMat(...rep), {side});
  if (fuzz) { const t = noiseTex(...rep); return new THREE.MeshStandardMaterial({color: hex, roughness: 1, map: t, bumpMap: t, bumpScale: 2, side}); }
  return new THREE.MeshStandardMaterial({color: hex, roughness: rough, emissive: emis ? hex : 0, emissiveIntensity: emis, side});
}
function part(geom, mat, [x, y, z], rot = [0, 0, 0], parent = scene, cast = true) {
  const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.rotation.set(...rot);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m);
  if (S > 1) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 30), lineM));
  return m;
}
// 블록 (벽·바닥·건물): 회색 또는 초록 격자 + 모서리 선
// grid: true = 4×4 잔격자, 숫자 = 그 수만큼 잔격자 (재질 공유)
function box(x, y, z, sx, sy, sz, grid = false, rot = [0, 0, 0]) {
  box.mats ??= {};
  const mat = S === 3 ? cyberMat() : grid === true ? greyMat() : grid ? (box.mats[grid] ??= greyMat(grid, grid)) : (box.base ??= new THREE.MeshStandardMaterial({color: 0xdedede, roughness: 0.9}));
  return part(new THREE.BoxGeometry(sx, sy, sz), mat, [x, y, z], rot);
}
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);
const cellTop = () => 0; // 바닥 변형은 터치 이후(장면 3)에만

// ---------- 일상 공간의 가구 (세 장면 공통 배치) ----------
// 선인장 줄기: 원통 + 반구 (CapsuleGeometry는 UV가 몰려 격자가 검은 띠로 보임)
function capsule(r, len, pos, rot, parent) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
  part(new THREE.CylinderGeometry(r, r, len, 24, 1, true), M(0x5c9e44, {rep: [8, Math.max(1, Math.round(len / 0.15))]}), [0, 0, 0], [0, 0, 0], g);
  const cap = M(0x5c9e44, {rep: [8, 4]});
  part(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap, [0, len / 2, 0], [0, 0, 0], g);
  part(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cap, [0, -len / 2, 0], [0, 0, 0], g);
}
const items = [];
const item = () => { const g = new THREE.Group(); scene.add(g); items.push(g); return g; };
function furnitureLiving() {
  const blue = M(0x6b74e8), green = M(0x5c9e44, {rep: [8, 2]}), wood = M(0xf0d2ae, {fuzz: false}), cream = M(0xf2d6b3, {fuzz: false});
  // 왼쪽 벽: 소파(벽에 등을 댐) + 쿠션 캐릭터 + 액자 + 사이드 테이블
  let g = item();
  part(rbox(0.85, 0.42, 2.0, 0.14), blue, [-1.78, 0.3, 1.9], [0, 0, 0], g);
  part(rbox(0.32, 0.95, 2.2, 0.14), blue, [-2.08, 0.62, 1.9], [0, 0, 0], g);
  part(rbox(0.95, 0.66, 0.34, 0.14), blue, [-1.8, 0.42, 0.75], [0, 0, 0], g);
  part(rbox(0.95, 0.66, 0.34, 0.14), blue, [-1.8, 0.42, 3.05], [0, 0, 0], g);
  g = item();
  const blob = part(new THREE.SphereGeometry(0.3, 48, 32), M(0xf6a9ae, {rep: [12, 6]}), [-1.85, 0.84, 1.45], [0, Math.PI / 2, 0], g); blob.scale.set(0.75, 1.15, 1);
  [1.38, 1.52].forEach(z => part(new THREE.SphereGeometry(0.018), M(0x111111, {fuzz: false}), [-1.62, 0.88, z], [0, 0, 0], g));
  g = item();
  part(rbox(0.06, 0.7, 0.9, 0.02), M(0xf1d5c4), [-2.22, 1.85, 1.9], [0, 0, 0], g, false);
  const sky = S === 1 ? canvasTex(256, (c, s) => { const gr = c.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, '#8fb3ef'); gr.addColorStop(1, '#f5a99a'); c.fillStyle = gr; c.fillRect(0, 0, s, s);
    c.fillStyle = 'rgba(255,255,255,.85)'; [[80, 90, 40], [120, 85, 30], [180, 140, 28]].forEach(([x, y, r]) => { c.beginPath(); c.ellipse(x, y, r, r * 0.45, 0, 0, 7); c.fill(); }); }) : null;
  part(new THREE.PlaneGeometry(0.75, 0.55), S === 1 ? new THREE.MeshStandardMaterial({map: sky, roughness: 1}) : M(0, {rep: [6, 4]}), [-2.185, 1.85, 1.9], [0, Math.PI / 2, 0], g, false);
  // 왼쪽 앞 모서리: 큰 선인장
  g = item();
  part(new THREE.CylinderGeometry(0.3, 0.24, 0.5, 40), M(0xf08a80, {rep: [10, 2]}), [-1.85, 0.25, 0.4], [0, 0, 0], g);
  capsule(0.17, 1.1, [-1.85, 1.15, 0.4], [0, 0, 0], g);
  capsule(0.1, 0.4, [-1.55, 1.35, 0.4], [0, 0, 0], g);
  capsule(0.09, 0.2, [-1.65, 1.1, 0.4], [0, 0, Math.PI / 2], g);
  capsule(0.1, 0.45, [-2.1, 1.2, 0.55], [0, 0, 0], g);
  // 오른쪽 벽: 서랍장 + 스탠드 + 화분, 둥근 거울, 선반
  g = item();
  part(rbox(0.5, 0.85, 1.4, 0.04), cream, [1.98, 0.43, 1.2], [0, 0, 0], g);
  for (const y of [0.25, 0.6]) for (const z of [0.8, 1.2, 1.6]) part(new THREE.SphereGeometry(0.025), M(0xc9a27c, {fuzz: false}), [1.72, y, z], [0, 0, 0], g);
  part(new THREE.CylinderGeometry(0.015, 0.015, 0.5, 8), wood, [2.0, 1.1, 0.75], [0, 0, 0], g);
  part(new THREE.CylinderGeometry(0.12, 0.2, 0.22, 32, 1, true), M(0xfff0e0, {fuzz: false, emis: 0.8, side: THREE.DoubleSide, rep: [10, 2]}), [2.0, 1.42, 0.75], [0, 0, 0], g);
  part(new THREE.CylinderGeometry(0.1, 0.08, 0.14, 24), M(0xf3a7a0, {fuzz: false, rep: [8, 2]}), [2.0, 0.93, 1.65], [0, 0, 0], g);
  part(new THREE.SphereGeometry(0.1, 24, 16), green, [2.0, 1.05, 1.65], [0, 0, 0], g);
  g = item();
  part(new THREE.CircleGeometry(0.3, 64), M(0xb7c2f2, {fuzz: false, rough: 0.6, rep: [8, 8]}), [2.24, 1.95, 1.2], [0, -Math.PI / 2, 0], g, false);
  g = item();
  part(rbox(0.28, 0.05, 1.0, 0.01), wood, [2.11, 1.6, 2.65], [0, 0, 0], g);
  [[2.35, 0xf6a9ae], [2.65, 0x9fd0a8], [2.95, 0xf2d24a]].forEach(([z, c]) => part(new THREE.CylinderGeometry(0.07, 0.06, 0.16, 24), M(c, {fuzz: false, rep: [8, 2]}), [2.1, 1.71, z], [0, 0, 0], g));
  // 오른쪽 앞 모서리: 작은 선인장
  g = item();
  part(new THREE.CylinderGeometry(0.13, 0.11, 0.24, 32), M(0xf6c0c6, {rep: [8, 2]}), [1.95, 0.12, 0.25], [0, 0, 0], g);
  capsule(0.08, 0.25, [1.95, 0.42, 0.25], [0, 0, 0], g);
  // 가운데 길: 러그와 작은 장난감만 (주사위, 공)
  g = item();
  part(new THREE.CylinderGeometry(1.0, 1.0, 0.012, 64), M(0xf7c3b2, {rep: [16, 1]}), [0, 0.006, 2.1], [0, 0, 0], g, false);
  const diceT = S === 1 ? canvasTex(256, (c, s) => { c.fillStyle = '#fbf7f2'; c.fillRect(0, 0, s, s); c.fillStyle = '#e0312f';
    [[.25, .25], [.75, .25], [.5, .5], [.25, .75], [.75, .75]].forEach(([x, y]) => { c.beginPath(); c.arc(x * s, y * s, s * 0.1, 0, 7); c.fill(); }); }) : null;
  g = item();
  part(rbox(0.32, 0.32, 0.32, 0.05), S === 1 ? new THREE.MeshStandardMaterial({map: diceT, roughness: 0.4}) : M(0, {rep: [3, 3]}), [0.85, cellTop(0.85, 2.7) + 0.16, 2.7], [0, 0.5, 0], g);
  const ballT = S === 1 ? canvasTex(256, (c, s) => { c.fillStyle = '#6fb6f2'; c.fillRect(0, 0, s, s); c.fillStyle = '#ffffff'; c.fillRect(0, s * 0.38, s, s * 0.24); c.fillStyle = '#f2d24a'; c.fillRect(0, s * 0.46, s, s * 0.08); }) : null;
  g = item();
  part(new THREE.SphereGeometry(0.18, 48, 32), S === 1 ? new THREE.MeshStandardMaterial({map: ballT, roughness: 0.3}) : M(0, {rep: [12, 6]}), [-0.45, cellTop(-0.45, 1.3) + 0.18, 1.3], [0.4, 0, 0.6], g);
}
// "나의 방" 가구·소품 (build_variants.py가 variants.html에 끼워 넣어요. ?room=living 이면 기존 거실)
// 실물 크기(m). 가운데 길(|x| < 0.75)에는 러그만 있어요. 왼쪽 벽 = 책장·협탁·침대, 정면 창 아래 = 수납 벤치·기타, 오른쪽 벽 = 책상·서랍장.
function furnitureMy() {
  const wood = M(0xf0d2ae, {fuzz: false}), cream = M(0xf2d6b3, {fuzz: false}), white = M(0xfbf7f2), dark = M(0x2b2b30, {fuzz: false});
  const acc = [0xf6a9ae, 0x9fd0a8, 0xf2d24a, 0x6b74e8, 0xf08a80, 0xfbf7f2];
  const B = (w, h, d, mat, pos, g, r = 0.01, rot = [0, 0, 0]) => part(rbox(w, h, d, Math.min(r, Math.min(w, h, d) / 2.2)), mat, pos, rot, g);
  const cyl = (r0, r1, h, mat, pos, g, rot = [0, 0, 0]) => part(new THREE.CylinderGeometry(r0, r1, h, 24), mat, pos, rot, g);
  const pot = (x, y, z, r, g, c = 0xf3a7a0) => { cyl(r, r * 0.8, r * 1.5, M(c, {fuzz: false, rep: [6, 1]}), [x, y + r * 0.75, z], g); part(new THREE.SphereGeometry(r * 1.1, 20, 14), M(0x5c9e44, {rep: [6, 3]}), [x, y + r * 2.1, z], [0, 0, 0], g); };
  const books = (x, y, z, g, n, yaw = 0) => { for (let i = 0; i < n; i++) B(0.15, 0.028, 0.2 + 0.01 * (i % 2), M(acc[(i * 2 + n) % 6], {fuzz: false, rep: [1, 2]}), [x, y + 0.014 + i * 0.03, z], g, 0.003, [0, yaw + 0.18 * i, 0]); };
  let g;
  // ----- 왼쪽 벽: 책장 0.62 × 1.8 × 0.3 (앞 모서리) -----
  g = item();
  B(0.02, 1.8, 0.62, wood, [-2.24, 0.9, 0.365], g, 0.004);
  for (const z of [0.065, 0.665]) B(0.3, 1.8, 0.02, wood, [-2.1, 0.9, z], g, 0.004);
  const shelfY = [0.02, 0.46, 0.9, 1.34, 1.79];
  for (const y of shelfY) B(0.3, 0.02, 0.58, wood, [-2.1, y, 0.365], g, 0.004);
  shelfY.slice(0, 4).forEach((y, k) => {
    let z = 0.085, i = k * 2;
    const end = 0.085 + 0.28 + 0.08 * ((k * 7) % 3);
    while (z < end) { const t = 0.026 + 0.008 * ((i * 5) % 3), h = 0.2 + 0.03 * ((i * 3) % 4); B(0.15, h, t, M(acc[i % 6], {fuzz: false, rep: [1, 2]}), [-2.12, y + 0.01 + h / 2, z + t / 2], g, 0.003); z += t + 0.003; i++; }
    if (k === 2) pot(-2.1, y + 0.01, 0.56, 0.045, g);
    if (k === 1) B(0.2, 0.14, 0.16, cream, [-2.1, y + 0.08, 0.55], g, 0.01);   // 수납 상자
    if (k === 3) part(new THREE.SphereGeometry(0.09, 24, 16), M(0x6fb6f2, {fuzz: false, rep: [8, 4]}), [-2.1, y + 0.1, 0.54], [0, 0, 0], g); // 지구본
  });
  // 협탁 + 스탠드 + 자명종 + 책
  g = item();
  B(0.42, 0.5, 0.4, cream, [-2.02, 0.25, 0.93], g, 0.02);
  part(new THREE.SphereGeometry(0.02), M(0xc9a27c, {fuzz: false}), [-1.8, 0.33, 0.93], [0, 0, 0], g);
  cyl(0.06, 0.06, 0.02, wood, [-2.08, 0.51, 0.85], g); cyl(0.01, 0.01, 0.24, wood, [-2.08, 0.63, 0.85], g);
  part(new THREE.CylinderGeometry(0.07, 0.11, 0.15, 24, 1, true), M(0xfff0e0, {fuzz: false, emis: 0.8, side: THREE.DoubleSide, rep: [8, 2]}), [-2.08, 0.8, 0.85], [0, 0, 0], g);
  B(0.05, 0.08, 0.1, M(0xf08a80, {fuzz: false}), [-2.05, 0.54, 1.05], g, 0.015);
  B(0.15, 0.025, 0.21, M(0x9fd0a8, {fuzz: false}), [-1.93, 0.513, 0.98], g, 0.004, [0, 0.3, 0]);
  // 싱글 침대 1.0 × 2.0 (머리맡이 협탁 쪽)
  g = item();
  B(1.0, 0.25, 2.0, wood, [-1.75, 0.125, 2.2], g, 0.02);
  B(1.0, 0.85, 0.06, wood, [-1.75, 0.425, 1.17], g, 0.02);                    // 헤드보드
  B(0.96, 0.2, 1.96, white, [-1.75, 0.35, 2.2], g, 0.06);                     // 매트리스 (윗면 0.45)
  B(1.02, 0.14, 1.35, M(0x6b74e8), [-1.75, 0.5, 2.5], g, 0.06);               // 이불
  B(0.9, 0.07, 0.34, M(0xf6a9ae), [-1.75, 0.6, 2.95], g, 0.03);               // 개어 둔 담요
  B(0.6, 0.13, 0.4, white, [-1.75, 0.52, 1.45], g, 0.06);                     // 베개
  B(0.4, 0.12, 0.4, M(0xf2d24a), [-2.0, 0.6, 1.5], g, 0.05, [0.5, 0, 0]);     // 쿠션
  g = item(); // 인형 (24 × 37cm)
  const blob = part(new THREE.SphereGeometry(0.16, 32, 24), M(0xf6a9ae, {rep: [6, 3]}), [-1.55, 0.74, 1.75], [0, Math.PI / 2, 0], g); blob.scale.set(0.75, 1.15, 1);
  [1.71, 1.79].forEach(z => part(new THREE.SphereGeometry(0.012), M(0x111111, {fuzz: false}), [-1.43, 0.77, z], [0, 0, 0], g));
  // 침대 위 벽: 액자 + 포스터(A2, A3) + 가랜드
  g = item();
  B(0.04, 0.5, 0.7, M(0xf1d5c4), [-2.23, 1.7, 2.3], g, 0.01);
  part(new THREE.PlaneGeometry(0.6, 0.4), M(0xb7c2f2, {fuzz: false, rep: [6, 4]}), [-2.205, 1.7, 2.3], [0, Math.PI / 2, 0], g, false);
  part(new THREE.PlaneGeometry(0.42, 0.59), M(0xf2d24a, {fuzz: false, rep: [4, 6]}), [-2.243, 1.75, 1.55], [0, Math.PI / 2, 0], g, false);
  part(new THREE.PlaneGeometry(0.3, 0.42), M(0xf08a80, {fuzz: false, rep: [3, 4]}), [-2.243, 1.95, 3.0], [0, Math.PI / 2, 0], g, false);
  for (let i = 0; i < 9; i++) { const z = 1.2 + i * 0.24, y = 2.42 - 0.12 * Math.sin(Math.PI * i / 8); B(0.006, 0.13, 0.11, M(acc[i % 5], {fuzz: false, rep: [1, 1]}), [-2.24, y, z], g, 0.002, [Math.PI / 4, 0, 0]); }
  // 슬리퍼 (침대 옆)
  g = item();
  for (const x of [-1.1, -0.97]) B(0.09, 0.035, 0.25, M(0xf2d24a), [x, 0.03, 2.25], g, 0.015, [0, 0.12, 0]);
  // ----- 정면 벽, 왼쪽 창 아래: 수납 벤치 1.0 × 0.4 × 0.38 + 방석 + 상자 -----
  g = item();
  B(1.0, 0.4, 0.38, cream, [-1.25, 0.2, 0.2], g, 0.02);
  B(0.42, 0.07, 0.34, M(0x6b74e8), [-1.5, 0.435, 0.2], g, 0.03);
  B(0.3, 0.2, 0.26, M(0xf2d6b3, {fuzz: false}), [-1.02, 0.5, 0.2], g, 0.01); B(0.22, 0.12, 0.2, M(0xf6a9ae, {fuzz: false}), [-1.02, 0.66, 0.2], g, 0.01);
  g = item(); // 창턱 화분 둘, 창턱 책
  pot(-1.52, 1.005, 0.1, 0.05, g); pot(-1.05, 1.005, 0.1, 0.04, g, 0xf2d24a);
  books(1.5, 1.005, 0.1, g, 3, 1.57);
  g = item(); // 공 (지름 22cm)
  part(new THREE.SphereGeometry(0.11, 32, 24), M(0x6fb6f2, {fuzz: false, rep: [8, 4]}), [-0.92, 0.11, 0.62], [0.4, 0, 0.6], g);
  // 정면 벽, 오른쪽 창 아래: 통기타 (길이 1.0)
  g = item();
  { const gt = new THREE.Group(); gt.position.set(1.15, 0, 0.2); gt.rotation.set(-0.14, 0, 0.05); g.add(gt);
    const body = M(0xf0d2ae, {fuzz: false, rep: [6, 2]});
    cyl(0.19, 0.19, 0.1, body, [0, 0.2, 0], gt, [Math.PI / 2, 0, 0]); cyl(0.145, 0.145, 0.1, body, [0, 0.43, 0], gt, [Math.PI / 2, 0, 0]);
    cyl(0.05, 0.05, 0.102, dark, [0, 0.36, 0], gt, [Math.PI / 2, 0, 0]);
    B(0.05, 0.46, 0.025, dark, [0, 0.76, 0.04], gt, 0.005); B(0.07, 0.16, 0.025, wood, [0, 1.02, 0.04], gt, 0.008); }
  // ----- 오른쪽 벽: 책상 1.2 × 0.6 × 0.73 -----
  g = item();
  B(0.6, 0.03, 1.2, wood, [1.95, 0.715, 1.2], g, 0.008);
  for (const x of [1.69, 2.21]) for (const z of [0.64, 1.76]) B(0.04, 0.7, 0.04, wood, [x, 0.35, z], g, 0.005);
  B(0.5, 0.5, 0.4, cream, [1.97, 0.44, 1.54], g, 0.015);                      // 책상 서랍
  for (const y of [0.3, 0.55]) part(new THREE.SphereGeometry(0.018), M(0xc9a27c, {fuzz: false}), [1.71, y, 1.54], [0, 0, 0], g);
  g = item(); // 모니터 24" + 키보드 + 마우스
  B(0.2, 0.015, 0.22, dark, [2.08, 0.738, 1.15], g, 0.004); B(0.03, 0.12, 0.04, dark, [2.12, 0.8, 1.15], g, 0.004);
  B(0.025, 0.33, 0.55, dark, [2.09, 1.01, 1.15], g, 0.008);
  part(new THREE.PlaneGeometry(0.52, 0.3), M(0xb7c2f2, {fuzz: false, emis: 0.45, rep: [6, 4]}), [2.076, 1.01, 1.15], [0, -Math.PI / 2, 0], g, false);
  B(0.13, 0.02, 0.36, white, [1.84, 0.74, 1.15], g, 0.006); B(0.06, 0.03, 0.1, white, [1.84, 0.745, 1.45], g, 0.012);
  g = item(); // 책상 스탠드, 머그, 연필꽂이, 책 더미
  cyl(0.015, 0.015, 0.5, wood, [2.0, 0.98, 0.75], g);
  part(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 32, 1, true), M(0xfff0e0, {fuzz: false, emis: 0.8, side: THREE.DoubleSide, rep: [10, 2]}), [2.0, 1.3, 0.75], [0, 0, 0], g);
  cyl(0.04, 0.035, 0.095, M(0xf6a9ae, {fuzz: false, rep: [6, 1]}), [1.98, 0.778, 1.66], g);
  cyl(0.035, 0.035, 0.1, M(0x9fd0a8, {fuzz: false, rep: [6, 1]}), [2.14, 0.78, 1.52], g);
  for (let i = 0; i < 4; i++) B(0.006, 0.17, 0.006, M(acc[i], {fuzz: false}), [2.14 + 0.012 * (i - 1.5), 0.85, 1.52 + 0.01 * (i % 2)], g, 0.002, [0.1 * (i - 1.5), 0, 0.08 * (i - 1.5)]);
  books(1.8, 0.73, 0.78, g, 3);
  g = item(); // 의자 (등받이가 길 쪽)
  B(0.45, 0.07, 0.45, M(0xf08a80), [1.24, 0.46, 1.15], g, 0.03); B(0.06, 0.45, 0.42, M(0xf08a80), [1.03, 0.76, 1.15], g, 0.025);
  cyl(0.03, 0.03, 0.38, dark, [1.24, 0.24, 1.15], g); cyl(0.26, 0.28, 0.04, dark, [1.24, 0.03, 1.15], g);
  // 책상 위 벽: 선반 + 컵·책, 메모판, 벽시계
  g = item();
  B(0.22, 0.03, 1.0, wood, [2.14, 1.72, 1.2], g, 0.006);
  [[0.9, 0xf6a9ae], [1.12, 0x9fd0a8], [1.34, 0xf2d24a]].forEach(([z, c]) => cyl(0.045, 0.04, 0.11, M(c, {fuzz: false, rep: [6, 1]}), [2.13, 1.79, z], g));
  for (let i = 0; i < 4; i++) B(0.15, 0.2 + 0.02 * (i % 2), 0.03, M(acc[(i + 3) % 6], {fuzz: false, rep: [1, 2]}), [2.15, 1.835 + 0.01 * (i % 2), 1.5 + i * 0.034], g, 0.004);
  g = item();
  B(0.02, 0.4, 0.55, M(0xf0d2ae, {fuzz: false}), [2.24, 1.38, 1.75], g, 0.004);
  [[1.47, 1.6, 0xf2d24a], [1.42, 1.78, 0xf6a9ae], [1.3, 1.63, 0x9fd0a8], [1.28, 1.86, 0xfbf7f2]].forEach(([y, z, c]) => B(0.004, 0.09, 0.09, M(c, {fuzz: false, rep: [1, 1]}), [2.226, y, z], g, 0.001, [0.1, 0, 0]));
  g = item();
  part(new THREE.CircleGeometry(0.15, 48), white, [2.243, 2.25, 0.6], [0, -Math.PI / 2, 0], g, false);
  B(0.01, 0.1, 0.012, dark, [2.236, 2.29, 0.6], g, 0.002); B(0.01, 0.012, 0.07, dark, [2.236, 2.25, 0.63], g, 0.002);
  // 책가방 (책상과 서랍장 사이)
  g = item(); B(0.17, 0.42, 0.3, M(0x6b74e8), [2.1, 0.21, 2.05], g, 0.06, [0, 0, 0.12]); B(0.05, 0.16, 0.2, M(0x6b74e8), [1.99, 0.14, 2.05], g, 0.02, [0, 0, 0.12]);
  // 서랍장 + 화분 + 책 + 스피커 + 둥근 거울
  g = item();
  B(0.5, 0.85, 1.2, cream, [1.98, 0.425, 2.95], g, 0.03);
  for (const y of [0.22, 0.5, 0.74]) for (const z of [2.65, 3.25]) part(new THREE.SphereGeometry(0.022), M(0xc9a27c, {fuzz: false}), [1.72, y, z], [0, 0, 0], g);
  g = item();
  pot(2.0, 0.85, 3.35, 0.08, g); books(1.98, 0.85, 2.55, g, 2); B(0.12, 0.18, 0.12, dark, [2.02, 0.94, 2.95], g, 0.02);
  g = item();
  part(new THREE.CircleGeometry(0.3, 64), M(0xb7c2f2, {fuzz: false, rough: 0.6, rep: [8, 8]}), [2.24, 1.6, 2.95], [0, -Math.PI / 2, 0], g, false);
  // 오른쪽 앞 모서리: 큰 선인장 화분
  g = item();
  part(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 40), M(0xf08a80, {rep: [10, 2]}), [1.98, 0.17, 0.28], [0, 0, 0], g);
  capsule(0.11, 0.7, [1.98, 0.75, 0.28], [0, 0, 0], g);
  capsule(0.065, 0.26, [1.77, 0.9, 0.28], [0, 0, 0], g);
  capsule(0.06, 0.15, [1.85, 0.74, 0.28], [0, 0, Math.PI / 2], g);
  // 가운데: 러그만
  g = item();
  part(new THREE.CylinderGeometry(1.0, 1.0, 0.012, 64), M(0xf7c3b2, {rep: [8, 8]}), [0, 0.006, 2.1], [0, 0, 0], g, false);
}
const furniture = new URLSearchParams(location.search).get('room') === 'living' ? furnitureLiving : furnitureMy;

// TOUCH ME 표시 디자인 (build_variants.py가 variants.html에 끼워 넣어요). ?sign=1~7, 1 = 기존, 7 = 선택안(기본)
// 판 0.75m × 0.75m, 그림 좌표는 512 기준. 손바닥 중심 (256, 200) = 높이 1.24m, 손 크기는 실물(약 20cm).
// dark = 장면 2(회색 벽)용: 색을 빼고 선을 어둡게.
function handPath(g) {
  g.beginPath(); g.roundRect(188, 190, 140, 120, 42);
  [[192, 92, 30, 130], [229, 72, 30, 150], [266, 82, 30, 140], [301, 114, 27, 110]].forEach(([x, y, w, h]) => g.roundRect(x, y, w, h, 15));
  g.save(); g.translate(200, 285); g.rotate(-0.9); g.roundRect(-16, -100, 32, 100, 16); g.restore();
}
// 손 윤곽선만 (겹친 안쪽 선은 지움)
function handOutline(g, color, w) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const o = c.getContext('2d'); o.scale(2, 2);
  o.strokeStyle = color; o.lineWidth = w * 2; o.lineJoin = 'round'; handPath(o); o.stroke();
  o.globalCompositeOperation = 'destination-out'; handPath(o); o.fill();
  g.drawImage(c, 0, 0, 512, 512);
}
const SIGNS = {
  // 2. 손바닥 페인트 자국 + 손글씨. 빛나지 않음
  2: {name: '손바닥 페인트', draw(g, dark) {
    g.fillStyle = dark ? '#3c3c3c' : '#fff3df'; handPath(g); g.fill();
    g.globalCompositeOperation = 'destination-out'; // 찍힌 자국처럼 군데군데 비게
    for (let i = 0; i < 260; i++) { const a = i * 2.399, r = 8 + (i * 37 % 150); g.globalAlpha = 0.5; g.beginPath(); g.arc(256 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.95, 1 + (i % 4), 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.save(); g.translate(256, 400); g.rotate(-0.06); g.font = '700 70px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.fillStyle = dark ? '#3c3c3c' : '#fff3df'; g.fillText('touch me!', 0, 0); g.restore();
  }},
  // 3. 벽에 붙인 종이(A2) + 마커 그림. 빛나지 않음
  3: {name: '붙여 둔 종이', draw(g, dark) {
    g.save(); g.translate(256, 240); g.rotate(0.025);
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = dark ? '#f1f1f1' : '#fffaf0'; g.fillRect(-143, -196, 286, 404); g.shadowColor = 'transparent';
    g.restore();
    handOutline(g, dark ? '#2a2a2a' : '#e2553f', 8);
    g.save(); g.translate(256, 400); g.rotate(0.025); g.font = '900 44px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = dark ? '#2a2a2a' : '#2b2b30'; g.fillText('TOUCH ME!', 0, 0); g.restore();
    g.fillStyle = dark ? 'rgba(170,170,170,.85)' : 'rgba(242,210,74,.85)'; // 마스킹 테이프
    [[120, 50, -0.5], [396, 58, 0.55]].forEach(([x, y, a]) => { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-26, -9, 52, 18); g.restore(); });
  }},
  // 4. 벽 버튼(지름 26cm): 눌러 보고 싶은 실물 느낌. 빛나지 않음
  4: {name: '벽 버튼', draw(g, dark) {
    const cx = 256, cy = 200;
    let gr = g.createLinearGradient(0, cy - 100, 0, cy + 100); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfc8bd');
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 16; g.shadowOffsetY = 7; g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 96, 0, 7); g.fill(); g.shadowColor = 'transparent';
    gr = g.createRadialGradient(cx - 22, cy - 28, 6, cx, cy, 78); gr.addColorStop(0, dark ? '#9a9a9a' : '#ff9c84'); gr.addColorStop(1, dark ? '#5a5a5a' : '#e2553f');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 76, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 77, 0, 7); g.stroke();
    g.save(); g.translate(cx, cy + 4); g.scale(0.52, 0.52); g.translate(-256, -196); g.fillStyle = '#fff'; handPath(g); g.fill(); g.restore();
    g.font = '900 48px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = dark ? '#2a2a2a' : '#fff'; g.fillText('TOUCH ME', cx, 366);
  }},
  // 5. 가는 선: 손 윤곽 + 모서리 괄호 + 작은 글씨. 빛나지 않음
  5: {name: '가는 선', draw(g, dark) {
    const ink = dark ? '#262626' : '#ffffff';
    handOutline(g, ink, 6);
    g.strokeStyle = ink; g.lineWidth = 6; g.lineCap = 'round';
    for (const [x, y, sx, sy] of [[140, 40, 1, 1], [372, 40, -1, 1], [140, 342, 1, -1], [372, 342, -1, -1]]) { g.beginPath(); g.moveTo(x, y + 40 * sy); g.lineTo(x, y); g.lineTo(x + 40 * sx, y); g.stroke(); }
    g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = ink; g.letterSpacing = '8px'; g.fillText('TOUCH ME', 260, 404);
  }},
  // 6. 네온 사인: 방 소품 같은 필기체. 은은하게 빛남
  6: {name: '네온 사인', glow: [2.2, 1.7, 1.0], plate: true, draw(g, dark) {
    if (dark) { g.fillStyle = 'rgba(25,25,25,.9)'; g.beginPath(); g.roundRect(96, 28, 320, 400, 44); g.fill(); }
    g.shadowColor = '#fff'; g.shadowBlur = 16;
    handOutline(g, '#fff', 5); handOutline(g, '#fff', 5);
    g.font = '700 62px "Segoe Script", "Segoe Print", cursive'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('touch me', 256, 392);
  }},
};
// 7. 가는 선 + 손 안쪽 페인트 (선택안). 빛나지 않음
SIGNS[7] = {name: '가는 선 + 페인트', draw(g, dark) {
  g.fillStyle = dark ? '#8c8c8c' : '#ff8f73'; handPath(g); g.fill();
  g.globalCompositeOperation = 'destination-out'; // 붓 자국처럼 군데군데 옅게
  for (let i = 0; i < 200; i++) { const a = i * 2.399, r = 6 + (i * 37 % 150); g.globalAlpha = 0.35; g.beginPath(); g.arc(256 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.95, 1 + (i % 3), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  SIGNS[5].draw(g, dark);
}};
const SIGN = +(new URLSearchParams(location.search).get('sign') || 7);
function touchSign(z, rgb, dark = false) {
  const d = SIGNS[SIGN];
  if (!d) return touchSignOrig(z, rgb, dark);
  const t = canvasTex(1024, g => { g.scale(2, 2); d.draw(g, dark); });
  const col = d.glow ? new THREE.Color(...d.glow) : new THREE.Color(0.92, 0.92, 0.92);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: !d.glow, color: col}));
  m.position.set(0, 1.16, z); scene.add(m);
}

// 투사 안 되는 3m 위 (실제 전시장 벽)
function mask(color) {
  const m = new THREE.MeshBasicMaterial({color});
  const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), m); f.position.set(0, 13, 0.02); scene.add(f);
  [-1, 1].forEach(s => { const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), m); p.rotation.y = -s * Math.PI / 2; p.position.set(s * 2.26, 13, 2); scene.add(p); });
}
// 창밖에서 들어오는 햇빛 (방향 d: 창문 → 방 안 바닥)
const sunDir = new THREE.Vector3(1, -5, 6.2).normalize();
function sunLight(color, intensity) {
  const sun = new THREE.DirectionalLight(color, intensity);
  sun.target.position.set(0, 0, 2.2); sun.position.copy(sun.target.position).addScaledVector(sunDir, -14); scene.add(sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 40});
  sun.shadow.bias = -0.0004; sun.shadow.radius = 4; scene.add(sun); return sun;
}
// 정면 창 2개 (좌·우), 가운데는 통벽. 블록 격자(0.5m)와 맞춤
const WINS = [[-1.75, -0.75], [0.75, 1.75]], WY = [1.0, 2.5];
const isWin = (i, j) => (i === 1 || i === 2 || i === 6 || i === 7) && j >= 2 && j <= 4;
function beams(opacity) {
  const k = 6.2 / 5, c = [];
  const proj = (x, y) => [x + y / 5, 0, y * k];
  const [y0, y1] = WY;
  for (const [x0, x1] of WINS) for (const [a, b] of [[[x0, y1], [x1, y1]], [[x0, y0], [x1, y0]], [[x0, y0], [x0, y1]], [[x1, y0], [x1, y1]]]) {
    const A = [a[0], a[1], 0], B = [b[0], b[1], 0], A2 = proj(...a), B2 = proj(...b);
    c.push(...A, ...B, ...B2, ...A, ...B2, ...A2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
  scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: 0xfff1dc, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide})));
}
// 창밖 풍경 (블록 건물)
// 창 너머 = 장면 3의 복도 (장면 1·2에서는 햇빛 가득한 흰 복도). transition.html의 복도와 같은 배치
function backCorridor() {
  const mat = S === 1 ? new THREE.MeshStandardMaterial({color: 0xf7f0e6, roughness: 0.7})
    : new THREE.MeshStandardMaterial({color: 0xf6f4f0, roughness: 0.75, map: gridTex('#ffffff', '#8a8a8a', 3, 4, 4)});
  const cb = (x, y, z, sx, sy, sz, rot = [0, 0, 0]) => part(new THREE.BoxGeometry(sx, sy, sz), mat, [x, y, z], rot, scene, false);
  for (let z = 0; z > -36; z -= 0.5) {
    const zc = z - 0.25;
    for (const s of [-1, 1]) for (let y = 0.25; y < 3; y += 0.5) cb(s * 2.75, y, zc, 1, 0.5, 0.5);
    for (let x = -2; x <= 2; x += 0.5) { cb(x, -0.25, zc, 0.5, 0.5, 0.5); cb(x, 3.25, zc, 0.5, 0.5, 0.5); }
  }
  const light = new THREE.MeshBasicMaterial({color: new THREE.Color(2.0, 1.94, 1.8), toneMapped: false});
  const bar = (geo, pos) => { const m = new THREE.Mesh(geo, light); m.position.set(...pos); scene.add(m); };
  for (let z = -1.5; z > -36; z -= 3) {
    
    cb(0, 2.85, z, 3.2, 0.3, 0.3);
    
  }
  for (let z = -0.75; z > -36; z -= 1.5) bar(new THREE.BoxGeometry(3.4, 0.03, 0.07), [0, 2.97, z]);

  [-2, -8, -16].forEach(z => { const p = new THREE.PointLight(0xfff2dc, 6, 9, 2); p.position.set(0, 2.4, z); scene.add(p); });
  const vp = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,.4)'), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, color: new THREE.Color(1.4, 1.3, 1.1)}));
  vp.position.set(0, 1.5, -34); vp.scale.setScalar(14); scene.add(vp); // 복도 끝 햇살
  scene.fog = new THREE.FogExp2(new THREE.Color(1.0, 0.97, 0.92), 0.03);
}
function outside() {
  const pastel = [0xfdfbf7, 0xf7c6d0, 0xd9d2ff, 0xc9efe0, 0xfde7b0];
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), S === 1 ? new THREE.MeshStandardMaterial({color: 0xf3dccb, roughness: 1}) : greyMat(60, 40));
  ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.002, -20.3); ground.receiveShadow = true; scene.add(ground);
  for (let i = 0; i < 16; i++) { // 멀리 낮게: 창 위쪽은 하늘
    const x = -14 + rnd() * 28, z = -16 - rnd() * 16, w = 1.5 + rnd() * 3, h = 2 + rnd() * 4, d = 1.5 + rnd() * 3;
    if (S === 1) { const m = new THREE.Mesh(rbox(w, h, d, 0.08), new THREE.MeshStandardMaterial({color: pastel[i % 5], roughness: 0.7})); m.position.set(x, h / 2, z); m.receiveShadow = true; scene.add(m); }
    else part(new THREE.BoxGeometry(w, h, d), greyMat(Math.round(w * 2), Math.round(h * 2)), [x, h / 2, z], [0, 0, 0], scene, false);
  }
  const skyT = canvasTex(256, (g, s) => { const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, S === 1 ? '#9cc4f5' : '#e9e9e9'); gr.addColorStop(0.75, S === 1 ? '#fff4e6' : '#ffffff'); gr.addColorStop(1, S === 1 ? '#fffaf2' : '#ffffff'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 50), new THREE.MeshBasicMaterial({map: skyT})); sky.position.set(0, 18, -40); scene.add(sky);
}

// 창틀 (장면 1·2 공통): 테두리 + 십자 창살 + 창턱
function windowFrames() {
  const [y0, y1] = WY, frameM = M(0xfaf1e6, {fuzz: false, rough: 0.6, rep: [2, 2]});
  const fb = (x, y, z, w, h, d) => part(new THREE.BoxGeometry(w, h, d), frameM, [x, y, z]);
  for (const [x0, x1] of WINS) {
    const xc = (x0 + x1) / 2, w = x1 - x0, yc = (y0 + y1) / 2, h = y1 - y0;
    fb(xc, y1 - 0.03, -0.15, w, 0.06, 0.3); fb(xc, y0 + 0.03, -0.15, w, 0.06, 0.3); fb(x0 + 0.03, yc, -0.15, 0.06, h, 0.3); fb(x1 - 0.03, yc, -0.15, 0.06, h, 0.3);
    fb(xc, yc, -0.15, 0.05, h, 0.05); fb(xc, y0 + h * 0.62, -0.15, w, 0.05, 0.05);
    fb(xc, y0 - 0.02, 0.06, w + 0.2, 0.05, 0.22);
  }
}

// 터치 유도 표시: 가운데 통벽, 손바닥 중심 높이 1.25m (어른 팔 높이, 어린이도 뻗으면 닿음), 손 크기 실물(약 25cm)
function touchSignOrig(z, rgb, dark = false) {
  const t = canvasTex(512, (g, s) => {
    const cx = 256, cy = 200;
    if (dark) { g.fillStyle = 'rgba(25,25,25,.9)'; g.beginPath(); g.roundRect(20, 0, 472, 512, 60); g.fill(); } // 밝은 벽 위 대비용 판
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 220); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#fff'; [[150, 0.7, 5], [185, 0.35, 3]].forEach(([r, a, w]) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); });
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 24;
    g.beginPath(); g.roundRect(188, 190, 140, 120, 42); g.fill(); // 손바닥
    [[192, 92, 30, 130], [229, 72, 30, 150], [266, 82, 30, 140], [301, 114, 27, 110]].forEach(([x, y, w, h]) => { g.beginPath(); g.roundRect(x, y, w, h, 15); g.fill(); });
    g.save(); g.translate(200, 285); g.rotate(-0.9); g.beginPath(); g.roundRect(-16, -100, 32, 100, 16); g.fill(); g.restore(); // 엄지
    const star = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
    star(70, 90, 26); star(445, 70, 20); star(455, 300, 30); star(60, 320, 16); star(400, 165, 12);
    g.font = '900 80px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.shadowBlur = 18;
    g.fillText('TOUCH ME!', cx, 470);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(...rgb)}));
  m.position.set(0, 1.16, z); scene.add(m); // 손바닥 중심 ≈ 1.24m, 글씨 ≈ 0.85m
}

// ---------- 1. 일상 공간 ----------
function daily() {
  renderer.toneMappingExposure = 1.18;
  scene.background = new THREE.Color(0x0b0b0e);
  const wallM = M(0x8c8ff0, {rep: [4, 3]});
  const L = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), wallM); L.rotation.y = Math.PI / 2; L.position.set(-2.25, 1.5, 2); L.receiveShadow = true; scene.add(L);
  const R = new THREE.Mesh(new THREE.PlaneGeometry(4, 3), wallM); R.rotation.y = -Math.PI / 2; R.position.set(2.25, 1.5, 2); R.receiveShadow = true; scene.add(R);
  const F = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 4), M(0xf09a8a, {rep: [5, 4]})); F.rotation.x = -Math.PI / 2; F.position.set(0, 0, 2); F.receiveShadow = true; scene.add(F);
  // 정면 벽 + 좌우 작은 창, 가운데 통벽
  const sh = new THREE.Shape(); sh.moveTo(-2.25, 0); sh.lineTo(2.25, 0); sh.lineTo(2.25, 3); sh.lineTo(-2.25, 3); sh.closePath();
  const [y0, y1] = WY;
  for (const [x0, x1] of WINS) { const hole = new THREE.Path(); hole.moveTo(x0, y0); hole.lineTo(x0, y1); hole.lineTo(x1, y1); hole.lineTo(x1, y0); hole.closePath(); sh.holes.push(hole); }
  const fw = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, {depth: 0.3, bevelEnabled: false}), M(0x8c8ff0, {rep: [1, 1]})); fw.position.z = -0.3; fw.castShadow = fw.receiveShadow = true; scene.add(fw);
  windowFrames();
  backCorridor();
  mask(0x0b0b0e);
  furniture();
  scene.add(new THREE.HemisphereLight(0xfff4ee, 0xe8a898, 1.05));
  sunLight(0xfff0dc, 5.0);
  const lamp = new THREE.PointLight(0xffc08a, 1.5, 3, 2); lamp.position.set(1.85, 1.35, 0.75); scene.add(lamp);
  const fill = new THREE.PointLight(0xffe2cf, 1.5, 8, 2); fill.position.set(0, 2.6, 2.8); scene.add(fill); // 바닥 햇빛 반사광
  beams(0.022);
  touchSign(0.012, [2.4, 2.1, 1.4]);
}

// ---------- 2. 공간 속으로: 회색 박스 + 토폴로지 ----------
function grey() {
  renderer.toneMappingExposure = 1.15;
  scene.background = new THREE.Color(0x141414);
  // 장면 1과 같은 구조(평평한 벽·바닥, 같은 창)를 0.25m 블록으로 촘촘히 나눔. 블록마다 2×2 잔격자.
  // 변형은 없음 — 블록 면이 1~2cm씩만 어긋나 박스로 읽히게.
  const B = 0.25, jz = () => { const r = rnd(); return r < 0.12 ? 0.02 : r < 0.24 ? -0.015 : 0; };
  for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) for (const s of [-1, 1]) { // 양쪽 벽
    const p = jz(); box(s * (2.25 - (p - B) / 2), B / 2 + j * B, B / 2 + i * B, B + p, B, B, 2);
  }
  const inWin = (x, y) => WINS.some(([x0, x1]) => x > x0 && x < x1) && y > WY[0] && y < WY[1];
  for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) { // 정면 벽 (창 = 개구부)
    const x = -2.25 + B / 2 + i * B, y = B / 2 + j * B;
    if (inWin(x, y)) continue;
    const p = jz(); box(x, y, (p - 0.3) / 2, B, B, 0.3 + p, 2);
  }
  for (let i = 0; i < 18; i++) for (let k = 0; k < 16; k++) { // 바닥
    const p = jz() * 0.5; box(-2.25 + B / 2 + i * B, (p - B) / 2, B / 2 + k * B, B, B + p, B, 2);
  }
  windowFrames();
  backCorridor();
  mask(0x141414);
  furniture();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 0.8));
  const fill = new THREE.DirectionalLight(0xffffff, 0.9); fill.position.set(-2, 4, 6); scene.add(fill);
  sunLight(0xffffff, 3.4);
  beams(0.05);
  touchSign(0.035, [2.4, 2.1, 1.4], true);
}

// ---------- 3. 정면 터치 후: 박스가 요동치며 초록 그리드로, 앞은 깊은 복도 ----------
function cyber() {
  renderer.toneMappingExposure = 1.0;
  scene.background = new THREE.Color(0x000000); scene.fog = new THREE.FogExp2(0x000000, 0.05);
  const jit = a => [(rnd() - 0.5) * a, (rnd() - 0.5) * a, (rnd() - 0.5) * a];
  // 방 양쪽 벽: 흔들리고 일부는 떨어져 나옴
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) for (const s of [-1, 1]) {
    const z = 0.25 + i * 0.5, y = 0.25 + j * 0.5;
    const p = (rnd() - 0.35) * 0.5;
    let x = s * (2.25 - (p - 1) / 2), yy = y, rot = jit(0.35);
    if (rnd() < 0.14 && z < 2.6) { x -=s * (0.4 + rnd() * 0.9); yy += rnd() * 0.6; rot = jit(1.4); }
    box(x, yy, z, 1 + p, 0.5, 0.5, true, rot);
  }
  // 방 바닥: 물결치며 일부 블록이 튀어오름
  for (let i = 0; i < 9; i++) for (let k = 0; k < 8; k++) {
    const x = -2 + i * 0.5, z = 0.25 + k * 0.5, t = 0.18 * Math.sin(1.8 * x + 2.2 * z) + (rnd() - 0.5) * 0.2;
    box(x, (t - 2.5) / 2, z, 0.5, t + 2.5, 0.5, true, jit(0.06));
    if (rnd() < 0.1) box(x, t + 0.6 + rnd() * 1.2, z, 0.4, 0.4, 0.4, true, jit(1.6));
  }
  // 정면 벽: 흩어지며 복도 안쪽으로 밀려남
  for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) {
    if (isWin(i, j) || rnd() < 0.25) continue;
    const x = -2 + i * 0.5, y = 0.25 + j * 0.5;
    box(x + (rnd() - 0.5) * 1.6, y + (rnd() - 0.35) * 1.4, -0.6 - rnd() * 5.5, 0.5, 0.5, 0.5, true, jit(2.4));
  }
  // 깊은 복도 (z 0 → -30): 벽·바닥·천장 블록 + 빛 띠
  const bright = c => new THREE.MeshBasicMaterial({color: new THREE.Color(...c), toneMapped: false});
  const barM = bright([0.6, 3.2, 1.0]), stripM = bright([0.3, 1.6, 0.5]);
  for (let z = 0; z > -30;) {
    const s = z > -9 ? 0.5 : 1.0, zc = z - s / 2;
    for (const sd of [-1, 1]) for (let y = s / 2; y < 3; y += s) {
      const p = rnd() < 0.12 ? s * 0.5 : 0;
      box(sd * (2.25 - (p - 1) / 2), y, zc, 1 + p, s, s, true);
    }
    for (let x = -2; x <= 2; x += 0.5) { box(x, -1.25, zc, 0.5, 2.5, s, true); box(x, 3.5, zc, 0.5, 1.0, s, true); }
    z -= s;
  }
  for (let z = -1; z > -30; z -= 2) {
    const ceil = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.04, 0.08), barM); ceil.position.set(0, 2.97, z); scene.add(ceil);
    for (const sd of [-1, 1]) { const v = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.4, 0.08), barM); v.position.set(sd * 2.22, 1.4, z); scene.add(v); }
  }
  for (let z = -0.5; z > -30; z -= 1) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.02, 0.55), stripM); st.position.set(0, 0.012, z); scene.add(st); }
  for (let z = -4; z > -30; z -= 4) { box(-2.05, 1.5, z, 0.3, 3, 0.3, true); box(2.05, 1.5, z, 0.3, 3, 0.3, true); box(0, 2.85, z, 4.4, 0.3, 0.3, true); }
  // 가구도 같은 그리드로: 들뜨고 흔들림
  furniture();
  for (const g of items) {
    const bb = new THREE.Box3().setFromObject(g), c = bb.getCenter(new THREE.Vector3());
    g.children.forEach(ch => ch.position.sub(c));
    g.position.copy(c).add(new THREE.Vector3((rnd() - 0.5) * 0.3, 0.15 + rnd() * 0.45, (rnd() - 0.5) * 0.3));
    g.rotation.set(...jit(0.6));
  }
  // 터치 지점에서 퍼지는 충격파
  const green = new THREE.Color(0.4, 2.4, 0.7);
  [[0.9, 0.55], [1.8, 0.3], [2.8, 0.15]].forEach(([r, o]) => {
    const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.015, r + 0.015, 128), new THREE.MeshBasicMaterial({color: green, transparent: true, opacity: o, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
    ring.position.set(0, 1.5, -0.4); scene.add(ring);
  });
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex('rgba(210,255,220,1)', 'rgba(60,255,110,.45)'), blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false}));
  glow.scale.set(2.2, 2.2, 1); glow.position.set(0, 1.5, -0.5); scene.add(glow);
  scene.add(new THREE.HemisphereLight(0x3cff70, 0x000000, 0.35));
  const top = new THREE.DirectionalLight(0x9cffb8, 0.9); top.position.set(1, 6, 4); scene.add(top);
  [-2, -8, -16].forEach(z => { const p = new THREE.PointLight(0x55ff80, 5, 9, 2); p.position.set(0, 2.4, z); scene.add(p); });
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.6, 0.4, 0.4));
  composer.addPass(new OutputPass());
  composer.render();
}

// ---------- 장면 1 → 2 전환: 체험자 발 위치에서 가까운 곳부터 장면 2로 ----------
// ?t=초 미리보기 / ?record 녹화 (record_transition.py)
// 두 장면을 같은 자리에 만들고, 셰이더에서 발 위치까지의 수평 거리 < R 이면 장면 2, 아니면 장면 1을 그림. 경계에 빛나는 선.
const Q = new URLSearchParams(location.search), RECORD = Q.has('record'), TPREV = Q.has('t') ? +Q.get('t') : 0;
const FPS = 30, DUR = 12;
const scene1 = new THREE.Scene(); scene = scene1; S = 1; daily();
const scene2 = new THREE.Scene(); scene = scene2; S = 2; grey();
const uR = {value: 0}, uC = {value: new THREE.Vector2()};
function patch(mat, inside) {
  if (mat.userData.patched) return; mat.userData.patched = true;
  mat.onBeforeCompile = sh => {
    sh.uniforms.uR = uR; sh.uniforms.uC = uC;
    sh.vertexShader = 'varying vec3 vRW;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vRW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = 'uniform float uR; uniform vec2 uC; varying vec3 vRW;\n' + sh.fragmentShader
      .replace('void main() {', 'void main() {\n  float rd = length(vRW.xz - uC) - uR;\n  if (' + (inside ? 'rd > 0.0' : 'rd < 0.0') + ') discard;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  gl_FragColor.rgb += vec3(1.0, 0.97, 0.9) * 0.9 * exp(-pow(rd / 0.025, 2.0)) * step(0.001, uR);');
  };
  mat.customProgramCacheKey = () => inside ? 'morph-in' : 'morph-out';
  mat.needsUpdate = true;
}
for (const [sc, inside] of [[scene1, false], [scene2, true]]) {
  sc.background = null;
  sc.traverse(o => {
    if (o.isSprite) { if (inside) o.visible = false; return; } // 복도 끝 햇살은 장면 1 것만
    if (o.material) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => patch(m, inside));
  });
}
return {scene1, scene2, uR, uC};
}

// 장면 2 → 터치 → 분해 → 초록 복도. update(t): t는 transition.html 타임라인(터치 1.5초)
export function makeTransition() {
const renderer = {toneMappingExposure: 1}, bloom = {};
let RESET = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
// TOUCH ME 표시 디자인 (build_variants.py가 variants.html에 끼워 넣어요). ?sign=1~7, 1 = 기존, 7 = 선택안(기본)
// 판 0.75m × 0.75m, 그림 좌표는 512 기준. 손바닥 중심 (256, 200) = 높이 1.24m, 손 크기는 실물(약 20cm).
// dark = 장면 2(회색 벽)용: 색을 빼고 선을 어둡게.
function handPath(g) {
  g.beginPath(); g.roundRect(188, 190, 140, 120, 42);
  [[192, 92, 30, 130], [229, 72, 30, 150], [266, 82, 30, 140], [301, 114, 27, 110]].forEach(([x, y, w, h]) => g.roundRect(x, y, w, h, 15));
  g.save(); g.translate(200, 285); g.rotate(-0.9); g.roundRect(-16, -100, 32, 100, 16); g.restore();
}
// 손 윤곽선만 (겹친 안쪽 선은 지움)
function handOutline(g, color, w) {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const o = c.getContext('2d'); o.scale(2, 2);
  o.strokeStyle = color; o.lineWidth = w * 2; o.lineJoin = 'round'; handPath(o); o.stroke();
  o.globalCompositeOperation = 'destination-out'; handPath(o); o.fill();
  g.drawImage(c, 0, 0, 512, 512);
}
const SIGNS = {
  // 2. 손바닥 페인트 자국 + 손글씨. 빛나지 않음
  2: {name: '손바닥 페인트', draw(g, dark) {
    g.fillStyle = dark ? '#3c3c3c' : '#fff3df'; handPath(g); g.fill();
    g.globalCompositeOperation = 'destination-out'; // 찍힌 자국처럼 군데군데 비게
    for (let i = 0; i < 260; i++) { const a = i * 2.399, r = 8 + (i * 37 % 150); g.globalAlpha = 0.5; g.beginPath(); g.arc(256 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.95, 1 + (i % 4), 0, 7); g.fill(); }
    g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    g.save(); g.translate(256, 400); g.rotate(-0.06); g.font = '700 70px "Segoe Print", "Comic Sans MS", cursive'; g.textAlign = 'center'; g.fillStyle = dark ? '#3c3c3c' : '#fff3df'; g.fillText('touch me!', 0, 0); g.restore();
  }},
  // 3. 벽에 붙인 종이(A2) + 마커 그림. 빛나지 않음
  3: {name: '붙여 둔 종이', draw(g, dark) {
    g.save(); g.translate(256, 240); g.rotate(0.025);
    g.shadowColor = 'rgba(0,0,0,.35)'; g.shadowBlur = 14; g.shadowOffsetY = 5; g.fillStyle = dark ? '#f1f1f1' : '#fffaf0'; g.fillRect(-143, -196, 286, 404); g.shadowColor = 'transparent';
    g.restore();
    handOutline(g, dark ? '#2a2a2a' : '#e2553f', 8);
    g.save(); g.translate(256, 400); g.rotate(0.025); g.font = '900 44px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = dark ? '#2a2a2a' : '#2b2b30'; g.fillText('TOUCH ME!', 0, 0); g.restore();
    g.fillStyle = dark ? 'rgba(170,170,170,.85)' : 'rgba(242,210,74,.85)'; // 마스킹 테이프
    [[120, 50, -0.5], [396, 58, 0.55]].forEach(([x, y, a]) => { g.save(); g.translate(x, y); g.rotate(a); g.fillRect(-26, -9, 52, 18); g.restore(); });
  }},
  // 4. 벽 버튼(지름 26cm): 눌러 보고 싶은 실물 느낌. 빛나지 않음
  4: {name: '벽 버튼', draw(g, dark) {
    const cx = 256, cy = 200;
    let gr = g.createLinearGradient(0, cy - 100, 0, cy + 100); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cfc8bd');
    g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 16; g.shadowOffsetY = 7; g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 96, 0, 7); g.fill(); g.shadowColor = 'transparent';
    gr = g.createRadialGradient(cx - 22, cy - 28, 6, cx, cy, 78); gr.addColorStop(0, dark ? '#9a9a9a' : '#ff9c84'); gr.addColorStop(1, dark ? '#5a5a5a' : '#e2553f');
    g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 76, 0, 7); g.fill();
    g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 77, 0, 7); g.stroke();
    g.save(); g.translate(cx, cy + 4); g.scale(0.52, 0.52); g.translate(-256, -196); g.fillStyle = '#fff'; handPath(g); g.fill(); g.restore();
    g.font = '900 48px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = dark ? '#2a2a2a' : '#fff'; g.fillText('TOUCH ME', cx, 366);
  }},
  // 5. 가는 선: 손 윤곽 + 모서리 괄호 + 작은 글씨. 빛나지 않음
  5: {name: '가는 선', draw(g, dark) {
    const ink = dark ? '#262626' : '#ffffff';
    handOutline(g, ink, 6);
    g.strokeStyle = ink; g.lineWidth = 6; g.lineCap = 'round';
    for (const [x, y, sx, sy] of [[140, 40, 1, 1], [372, 40, -1, 1], [140, 342, 1, -1], [372, 342, -1, -1]]) { g.beginPath(); g.moveTo(x, y + 40 * sy); g.lineTo(x, y); g.lineTo(x + 40 * sx, y); g.stroke(); }
    g.font = '700 38px Arial, sans-serif'; g.textAlign = 'center'; g.fillStyle = ink; g.letterSpacing = '8px'; g.fillText('TOUCH ME', 260, 404);
  }},
  // 6. 네온 사인: 방 소품 같은 필기체. 은은하게 빛남
  6: {name: '네온 사인', glow: [2.2, 1.7, 1.0], plate: true, draw(g, dark) {
    if (dark) { g.fillStyle = 'rgba(25,25,25,.9)'; g.beginPath(); g.roundRect(96, 28, 320, 400, 44); g.fill(); }
    g.shadowColor = '#fff'; g.shadowBlur = 16;
    handOutline(g, '#fff', 5); handOutline(g, '#fff', 5);
    g.font = '700 62px "Segoe Script", "Segoe Print", cursive'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText('touch me', 256, 392);
  }},
};
// 7. 가는 선 + 손 안쪽 페인트 (선택안). 빛나지 않음
SIGNS[7] = {name: '가는 선 + 페인트', draw(g, dark) {
  g.fillStyle = dark ? '#8c8c8c' : '#ff8f73'; handPath(g); g.fill();
  g.globalCompositeOperation = 'destination-out'; // 붓 자국처럼 군데군데 옅게
  for (let i = 0; i < 200; i++) { const a = i * 2.399, r = 6 + (i * 37 % 150); g.globalAlpha = 0.35; g.beginPath(); g.arc(256 + r * Math.cos(a), 200 + r * Math.sin(a) * 0.95, 1 + (i % 3), 0, 7); g.fill(); }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
  SIGNS[5].draw(g, dark);
}};
const SIGN = +(new URLSearchParams(location.search).get('sign') || 7);
function touchSign(z, rgb, dark = false) {
  const d = SIGNS[SIGN];
  if (!d) return touchSignOrig(z, rgb, dark);
  const t = canvasTex(1024, g => { g.scale(2, 2); d.draw(g, dark); });
  const col = d.glow ? new THREE.Color(...d.glow) : new THREE.Color(0.92, 0.92, 0.92);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: !d.glow, color: col}));
  m.position.set(0, 1.16, z); scene.add(m);
}

const W = 1920, H = 1080, FPS = 30, DUR = 18.5;
const T_TOUCH = 1.5, T_BREAK = 4.0, T_G0 = 5.0, T_CALM = 11, T_SETTLED = 13;
const Z_FAR = -36, VP = new THREE.Vector3(0, 1.5, -34); // 복도 끝 = 소실점
// 초록 물결이 z에 닿는 시각: 복도(먼 끝→정면 벽)는 2.5초, 방(정면 벽→입구 4m)은 1.6초
const tfOf = z => z < 0 ? T_G0 + 2.5 * Math.min(1, Math.max(0, (z - Z_FAR) / -Z_FAR)) : T_G0 + 2.5 + z * 0.4;
let seed = 7;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const gauss = (x, w) => Math.exp(-((x / w) ** 2));
function canvasTex(size, draw, rx = 1, ry = 1) {
  const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 8; return t;
}
const texCache = {};
function gridTex(bg, line, w, rx, ry) {
  const key = bg + line + w;
  texCache[key] ??= canvasTex(256, (g, s) => { g.fillStyle = bg; g.fillRect(0, 0, s, s); g.strokeStyle = line; g.lineWidth = w; g.strokeRect(0, 0, s, s); });
  const t = texCache[key].clone(); t.repeat.set(rx, ry); t.needsUpdate = true; return t;
}
const glowTex = (inner, mid) => canvasTex(256, (g, s) => { const gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); gr.addColorStop(0, inner); gr.addColorStop(0.25, mid); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
const rbox = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);

// 재질: 회색+격자(장면 2) ↔ 검정+초록 격자(장면 3)
const lineGrey = new THREE.LineBasicMaterial({color: 0x1a1a1a, visible: false});
const lineGreen = new THREE.LineBasicMaterial({color: new THREE.Color(0.1, 0.8, 0.34), toneMapped: false});
const greyMat = (rx = 4, ry = 4) => new THREE.MeshStandardMaterial({color: 0xdcdcdc, roughness: 0.85, map: gridTex('#ffffff', '#4a4a4a', 4, rx, ry)});
function neonB(m) { // 월드 좌표 1m 굵은 선을 얹음 (인터랙션 장면의 neon 셰이더와 같은 간격·색)
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vNW, vNN;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vNW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = 'varying vec3 vNW, vNN;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 an = abs(vNN), wc = vNW - vec3(0.5, 0.0, 0.0); vec2 wu = an.x > 0.5 ? wc.yz : an.y > 0.5 ? wc.xz : wc.xy, mj = abs(fract(wu + 0.5) - 0.5);
    float dM = min(mj.x, mj.y), aM = fwidth(dM), kf = smoothstep(1.2, 18.0, length(vNW - cameraPosition)), wM = mix(0.006, 0.0014, kf), far = mix(1.0, 0.12, pow(kf, 0.8));
    totalEmissiveRadiance = totalEmissiveRadiance * far + vec3(0.12, 1.0, 0.42) * far * (2.4 * (1.0 - smoothstep(wM - aM, wM + aM, dM)) + 0.3 * exp(-dM / 0.014)); }`); };
  m.customProgramCacheKey = () => 'neonB'; return m; }
const cyberMat = (rx = 4, ry = 4) => neonB(new THREE.MeshStandardMaterial({color: 0x000302, roughness: 0.55, metalness: 0.2, emissive: new THREE.Color(0.12, 1.0, 0.42), emissiveIntensity: 0.55, emissiveMap: gridTex('#000000', '#ffffff', 4, rx, ry), side: THREE.DoubleSide}));
const greyBlock = greyMat(2, 2), cyberBlock = cyberMat(1, 1), cyberCorr = cyberMat(2, 2), cyberFurn = cyberMat(8, 8);
function part(geom, mat, [x, y, z], rot = [0, 0, 0], parent = scene, cast = true) {
  const m = new THREE.Mesh(geom, mat); m.position.set(x, y, z); m.rotation.set(...rot);
  m.castShadow = cast; m.receiveShadow = true; parent.add(m);
  m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 30), lineGrey));
  m.userData.grey = mat; return m;
}
// green=true: 초록 그리드로, false: 회색으로
function setLook(obj, green) {
  obj.traverse(o => {
    if (o.isLineSegments) o.material = green ? lineGreen : lineGrey;
    else if (o.isMesh && o.userData.grey) o.material = green ? (o.userData.cyber || cyberFurn) : o.userData.grey;
  });
}

const noiseT = canvasTex(512, (g, s) => { const img = g.createImageData(s, s); for (let i = 0; i < s * s; i++) { const v = 205 + Math.random() * 50; img.data.set([v, v, v, 255], i * 4); } g.putImageData(img, 0, 0); });
const colM0 = (hex, {fuzz = true, rep = [4, 4], rough = 0.8, emis = 0, side = THREE.FrontSide} = {}) => fuzz
  ? new THREE.MeshStandardMaterial({color: hex, roughness: 1, map: noiseT, bumpMap: noiseT, bumpScale: 2, side})
  : new THREE.MeshStandardMaterial({color: hex, roughness: rough, emissive: emis ? hex : 0, emissiveIntensity: emis, side});
const uGridR = {value: 0}, uT = {value: 0}, uLook = {value: +(new URLSearchParams(location.search).get('look') || 2)};
const colM = (hex, o = {}) => { const m = colM0(hex, o), rp = o.rep || [4, 4];
  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, {uGridR, uT, uLook, uRoom: {value: o.room ?? 1}, uRep: {value: new THREE.Vector2(rp[0] * 2, rp[1] * 2)}});
    sh.vertexShader = 'varying vec2 vGUv; varying vec3 vLP, vObjO;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  vGUv = uv; vLP = position; vObjO = modelMatrix[3].xyz;');
    sh.fragmentShader = 'uniform float uGridR, uLook, uT, uRoom; uniform vec2 uRep; varying vec2 vGUv; varying vec3 vLP, vObjO;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
  vec2 gu = vGUv * uRep, gd = abs(fract(gu - 0.5) - 0.5), gq = gd / max(fwidth(gu), vec2(1e-5));
  float wgl = 1.0 - smoothstep(0.7, 1.7, min(gq.x, gq.y));
  float cd = distance((floor(vLP / 0.1) + 0.5) * 0.1, vec3(-0.2, 0.18, 0.12));        // 칸 중심 → 시작 모서리 거리
  float wp = vObjO.z < -0.35 ? 1.0 : clamp((uGridR - distance(vObjO, vec3(0.0, 1.24, 0.0))) / 1.5, 0.0, 1.0);
  float wrv = step(cd, floor(wp * 12.0 + 0.001) / 12.0 * 1.9) * step(0.001, wp) * step(0.001, uGridR) * step(1.5, uLook) * uRoom;
  float tg = (vObjO.z < 0.0 ? 5.0 + 2.5 * clamp((vObjO.z + 36.0) / 36.0, 0.0, 1.0) : 7.5 + vObjO.z * 0.4) + 0.25 * (0.5 + 0.5 * sin(vObjO.x * 2.7 + vObjO.y * 3.3 + vObjO.z * 1.9));
  float pg = clamp((uT - tg) / 0.45, 0.0, 1.0), wgr = step(cd, floor(pg * 8.0 + 0.001) / 8.0 * 1.9) * step(0.001, pg); // 초록 전환
  if (uLook > 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93), wrv);
  #include <map_fragment>
  if (uLook > 2.5) diffuseColor.rgb *= 1.0 - 0.9 * wgl * wrv;
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.0006, 0.003, 0.001), wgr);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (uLook < 2.5) totalEmissiveRadiance += vec3(0.85) * wgl * wrv; else totalEmissiveRadiance *= 1.0 - wrv;
  float ggl = max(wgl, 1.0 - smoothstep(0.02, 0.035, min(gd.x, gd.y)));
  totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.12, 1.0, 0.42) * 0.45 * ggl, wgr);`); };
  m.customProgramCacheKey = () => 'wgrid'; return m; };
const colWall = colM(0x8c8ff0, {rep: [1, 1]}), colFloor = colM(0xf09a8a, {rep: [1, 1]});
// ---------- 방 (장면 2 구조: 0.25m 블록) ----------
const WINS = [[-1.75, -0.75], [0.75, 1.75]], WY = [1.0, 2.5];
const TP = new THREE.Vector3(0, 1.24, 0); // 터치 지점 (손바닥 중심)
const B = 0.25, blocks = [];
const jz = () => { const r = rnd(); return 0; };
const greyFine = greyMat(2, 2), cyberFine = cyberMat(1, 1);
const clusters = {};
function addBlock(pos, size, n, kind, gm = greyBlock, cm = cyberBlock) {
  const m = part(new THREE.BoxGeometry(...size), kind === 'floor' ? colFloor : colWall, pos); m.userData.cyber = cm;
  const base = new THREE.Vector3(...pos), r0 = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
  const ax = kind === 'side' ? [1, 2] : kind === 'front' ? [0, 1] : [0, 2], cc = base.clone();
  for (const a of ax) cc.setComponent(a, (Math.floor(pos[a] / 0.5 + 1e-6) + 0.5) * 0.5);
  const ck = kind + (pos[0] < 0) + ax.map(a => cc.getComponent(a)).join(','), cl = clusters[ck] ??= {r: r0, on: r0[0] < 0.55};
  const r = cl.on ? cl.r : r0, pv = cl.on ? cc : null, d = (pv || base).distanceTo(TP);
  if (pv) pos = cc.toArray();
  // 날아가는 블록: 정면 벽 전부(터치 지점에서 가까운 것부터), 옆벽·바닥은 12%
  const fly = kind === 'front' || r[5] < 0.12;
  const ang = (Math.atan2(pos[1] - TP.y, pos[0] - TP.x) / (2 * Math.PI) + 1) % 1;
  const td = kind === 'front' ? T_BREAK + d * 0.95 + 0.55 * ang + r[4] * 0.2 : T_BREAK + 1.2 + pos[2] * 0.75 + r[4] * 0.6;
  const gj = 0.5 * (0.5 + 0.5 * Math.sin(pos[0] * 2.7 + pos[1] * 3.3 + pos[2] * 1.9)) + 0.35 * r[1]; // 초록 물결 시차 (경계가 들쑥날쑥)
  blocks.push({m, base, n: new THREE.Vector3(...n), kind, d, fly, td, gj, dur: 4.6 + r[2] * 2, tgt: flyTarget(r), r, pv, green: false});
}
// 소실점 근처의 도착점 (조금씩 흩어지게)
function flyTarget(r) { return new THREE.Vector3(VP.x + (r[0] - 0.5) * 2.4, VP.y + (r[1] - 0.5) * 1.6, VP.z + r[2] * 6); }
// a(0~1)만큼 날아간 위치: 처음엔 천천히, 점점 빨라짐 + 둥실한 흔들림
function flyPos(out, from, to, a, ph) {
  const e = a * a * (1.6 - 0.6 * a);
  out.lerpVectors(from, to, e);
  const sw = 0.75 * Math.sin(Math.PI * a) * (1 - 0.5 * a), th = 4.5 * a + ph; // 소용돌이 흐름을 타고
  out.x += sw * Math.cos(th); out.y += 0.7 * sw * Math.sin(th) + 0.35 * sw;
  return out;
}
for (let i = 0; i < 16; i++) for (let j = 0; j < 12; j++) for (const s of [-1, 1]) {
  const p = jz(); addBlock([s * (2.25 - (p - 1) / 2), B / 2 + j * B, B / 2 + i * B], [1 + p, B, B], [-s, 0, 0], 'side'); // 깊이 1m: 꺼져도 틈이 안 보임
}
const inWin = (x, y) => WINS.some(([x0, x1]) => x > x0 && x < x1) && y > WY[0] && y < WY[1];
const BF = 0.25; // 터치하는 정면 벽은 더 잘게: 울렁임이 잘 보이도록
for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) {
  const x = -2.25 + BF / 2 + i * BF, y = BF / 2 + j * BF;
  if (inWin(x, y)) continue;
  const p = jz() * 0.5; addBlock([x, y, (p - 0.3) / 2], [BF, BF, 0.3 + p], [0, 0, 1], 'front', greyFine, cyberFine);
}
for (let i = 0; i < 18; i++) for (let k = 0; k < 16; k++) {
  const p = jz() * 0.5; addBlock([-2.25 + B / 2 + i * B, (p - 1) / 2, B / 2 + k * B], [B, 1 + p, B], [0, 1, 0], 'floor');
}
// 창틀 (정면 벽과 함께 흩어짐)
const frames = new THREE.Group(); scene.add(frames);
{
  const [y0, y1] = WY, fm = colM(0xfaf1e6, {fuzz: false, rough: 0.6});
  const fb = (x, y, z, w, h, d) => part(new THREE.BoxGeometry(w, h, d), fm, [x, y, z], [0, 0, 0], frames);
  for (const [x0, x1] of WINS) {
    const xc = (x0 + x1) / 2, w = x1 - x0, yc = (y0 + y1) / 2, h = y1 - y0;
    fb(xc, y1 - 0.03, -0.15, w, 0.06, 0.3); fb(xc, y0 + 0.03, -0.15, w, 0.06, 0.3); fb(x0 + 0.03, yc, -0.15, 0.06, h, 0.3); fb(x1 - 0.03, yc, -0.15, 0.06, h, 0.3);
    fb(xc, yc, -0.15, 0.05, h, 0.05); fb(xc, y0 + h * 0.62, -0.15, w, 0.05, 0.05); fb(xc, y0 - 0.02, 0.06, w + 0.2, 0.05, 0.22);
  }
}

// ---------- 가구 (장면 1과 같은 배치, 회색 토폴로지) ----------
const items = [];
const M = colM;
const item = () => { const g = new THREE.Group(); scene.add(g); items.push(g); return g; };
function capsule(r, len, pos, rot, parent) {
  const g = new THREE.Group(); g.position.set(...pos); g.rotation.set(...rot); parent.add(g);
  part(new THREE.CylinderGeometry(r, r, len, 24, 1, true), M(0, {rep: [8, Math.max(1, Math.round(len / 0.15))]}), [0, 0, 0], [0, 0, 0], g);
  const cap = M(0, {rep: [8, 4]});
  part(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), cap, [0, len / 2, 0], [0, 0, 0], g);
  part(new THREE.SphereGeometry(r, 24, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), cap, [0, -len / 2, 0], [0, 0, 0], g);
}
// "나의 방" 가구·소품 (build_variants.py가 variants.html에 끼워 넣어요. ?room=living 이면 기존 거실)
// 실물 크기(m). 가운데 길(|x| < 0.75)에는 러그만 있어요. 왼쪽 벽 = 책장·협탁·침대, 정면 창 아래 = 수납 벤치·기타, 오른쪽 벽 = 책상·서랍장.
function furnitureMy() {
  const wood = M(0xf0d2ae, {fuzz: false}), cream = M(0xf2d6b3, {fuzz: false}), white = M(0xfbf7f2), dark = M(0x2b2b30, {fuzz: false});
  const acc = [0xf6a9ae, 0x9fd0a8, 0xf2d24a, 0x6b74e8, 0xf08a80, 0xfbf7f2];
  const B = (w, h, d, mat, pos, g, r = 0.01, rot = [0, 0, 0]) => part(rbox(w, h, d, Math.min(r, Math.min(w, h, d) / 2.2)), mat, pos, rot, g);
  const cyl = (r0, r1, h, mat, pos, g, rot = [0, 0, 0]) => part(new THREE.CylinderGeometry(r0, r1, h, 24), mat, pos, rot, g);
  const pot = (x, y, z, r, g, c = 0xf3a7a0) => { cyl(r, r * 0.8, r * 1.5, M(c, {fuzz: false, rep: [6, 1]}), [x, y + r * 0.75, z], g); part(new THREE.SphereGeometry(r * 1.1, 20, 14), M(0x5c9e44, {rep: [6, 3]}), [x, y + r * 2.1, z], [0, 0, 0], g); };
  const books = (x, y, z, g, n, yaw = 0) => { for (let i = 0; i < n; i++) B(0.15, 0.028, 0.2 + 0.01 * (i % 2), M(acc[(i * 2 + n) % 6], {fuzz: false, rep: [1, 2]}), [x, y + 0.014 + i * 0.03, z], g, 0.003, [0, yaw + 0.18 * i, 0]); };
  let g;
  // ----- 왼쪽 벽: 책장 0.62 × 1.8 × 0.3 (앞 모서리) -----
  g = item();
  B(0.02, 1.8, 0.62, wood, [-2.24, 0.9, 0.365], g, 0.004);
  for (const z of [0.065, 0.665]) B(0.3, 1.8, 0.02, wood, [-2.1, 0.9, z], g, 0.004);
  const shelfY = [0.02, 0.46, 0.9, 1.34, 1.79];
  for (const y of shelfY) B(0.3, 0.02, 0.58, wood, [-2.1, y, 0.365], g, 0.004);
  shelfY.slice(0, 4).forEach((y, k) => {
    let z = 0.085, i = k * 2;
    const end = 0.085 + 0.28 + 0.08 * ((k * 7) % 3);
    while (z < end) { const t = 0.026 + 0.008 * ((i * 5) % 3), h = 0.2 + 0.03 * ((i * 3) % 4); B(0.15, h, t, M(acc[i % 6], {fuzz: false, rep: [1, 2]}), [-2.12, y + 0.01 + h / 2, z + t / 2], g, 0.003); z += t + 0.003; i++; }
    if (k === 2) pot(-2.1, y + 0.01, 0.56, 0.045, g);
    if (k === 1) B(0.2, 0.14, 0.16, cream, [-2.1, y + 0.08, 0.55], g, 0.01);   // 수납 상자
    if (k === 3) part(new THREE.SphereGeometry(0.09, 24, 16), M(0x6fb6f2, {fuzz: false, rep: [8, 4]}), [-2.1, y + 0.1, 0.54], [0, 0, 0], g); // 지구본
  });
  // 협탁 + 스탠드 + 자명종 + 책
  g = item();
  B(0.42, 0.5, 0.4, cream, [-2.02, 0.25, 0.93], g, 0.02);
  part(new THREE.SphereGeometry(0.02), M(0xc9a27c, {fuzz: false}), [-1.8, 0.33, 0.93], [0, 0, 0], g);
  cyl(0.06, 0.06, 0.02, wood, [-2.08, 0.51, 0.85], g); cyl(0.01, 0.01, 0.24, wood, [-2.08, 0.63, 0.85], g);
  part(new THREE.CylinderGeometry(0.07, 0.11, 0.15, 24, 1, true), M(0xfff0e0, {fuzz: false, emis: 0.8, side: THREE.DoubleSide, rep: [8, 2]}), [-2.08, 0.8, 0.85], [0, 0, 0], g);
  B(0.05, 0.08, 0.1, M(0xf08a80, {fuzz: false}), [-2.05, 0.54, 1.05], g, 0.015);
  B(0.15, 0.025, 0.21, M(0x9fd0a8, {fuzz: false}), [-1.93, 0.513, 0.98], g, 0.004, [0, 0.3, 0]);
  // 싱글 침대 1.0 × 2.0 (머리맡이 협탁 쪽)
  g = item();
  B(1.0, 0.25, 2.0, wood, [-1.75, 0.125, 2.2], g, 0.02);
  B(1.0, 0.85, 0.06, wood, [-1.75, 0.425, 1.17], g, 0.02);                    // 헤드보드
  B(0.96, 0.2, 1.96, white, [-1.75, 0.35, 2.2], g, 0.06);                     // 매트리스 (윗면 0.45)
  B(1.02, 0.14, 1.35, M(0x6b74e8), [-1.75, 0.5, 2.5], g, 0.06);               // 이불
  B(0.9, 0.07, 0.34, M(0xf6a9ae), [-1.75, 0.6, 2.95], g, 0.03);               // 개어 둔 담요
  B(0.6, 0.13, 0.4, white, [-1.75, 0.52, 1.45], g, 0.06);                     // 베개
  B(0.4, 0.12, 0.4, M(0xf2d24a), [-2.0, 0.6, 1.5], g, 0.05, [0.5, 0, 0]);     // 쿠션
  g = item(); // 인형 (24 × 37cm)
  const blob = part(new THREE.SphereGeometry(0.16, 32, 24), M(0xf6a9ae, {rep: [6, 3]}), [-1.55, 0.74, 1.75], [0, Math.PI / 2, 0], g); blob.scale.set(0.75, 1.15, 1);
  [1.71, 1.79].forEach(z => part(new THREE.SphereGeometry(0.012), M(0x111111, {fuzz: false}), [-1.43, 0.77, z], [0, 0, 0], g));
  // 침대 위 벽: 액자 + 포스터(A2, A3) + 가랜드
  g = item();
  B(0.04, 0.5, 0.7, M(0xf1d5c4), [-2.23, 1.7, 2.3], g, 0.01);
  part(new THREE.PlaneGeometry(0.6, 0.4), M(0xb7c2f2, {fuzz: false, rep: [6, 4]}), [-2.205, 1.7, 2.3], [0, Math.PI / 2, 0], g, false);
  part(new THREE.PlaneGeometry(0.42, 0.59), M(0xf2d24a, {fuzz: false, rep: [4, 6]}), [-2.243, 1.75, 1.55], [0, Math.PI / 2, 0], g, false);
  part(new THREE.PlaneGeometry(0.3, 0.42), M(0xf08a80, {fuzz: false, rep: [3, 4]}), [-2.243, 1.95, 3.0], [0, Math.PI / 2, 0], g, false);
  for (let i = 0; i < 9; i++) { const z = 1.2 + i * 0.24, y = 2.42 - 0.12 * Math.sin(Math.PI * i / 8); B(0.006, 0.13, 0.11, M(acc[i % 5], {fuzz: false, rep: [1, 1]}), [-2.24, y, z], g, 0.002, [Math.PI / 4, 0, 0]); }
  // 슬리퍼 (침대 옆)
  g = item();
  for (const x of [-1.1, -0.97]) B(0.09, 0.035, 0.25, M(0xf2d24a), [x, 0.03, 2.25], g, 0.015, [0, 0.12, 0]);
  // ----- 정면 벽, 왼쪽 창 아래: 수납 벤치 1.0 × 0.4 × 0.38 + 방석 + 상자 -----
  g = item();
  B(1.0, 0.4, 0.38, cream, [-1.25, 0.2, 0.2], g, 0.02);
  B(0.42, 0.07, 0.34, M(0x6b74e8), [-1.5, 0.435, 0.2], g, 0.03);
  B(0.3, 0.2, 0.26, M(0xf2d6b3, {fuzz: false}), [-1.02, 0.5, 0.2], g, 0.01); B(0.22, 0.12, 0.2, M(0xf6a9ae, {fuzz: false}), [-1.02, 0.66, 0.2], g, 0.01);
  g = item(); // 창턱 화분 둘, 창턱 책
  pot(-1.52, 1.005, 0.1, 0.05, g); pot(-1.05, 1.005, 0.1, 0.04, g, 0xf2d24a);
  books(1.5, 1.005, 0.1, g, 3, 1.57);
  g = item(); // 공 (지름 22cm)
  part(new THREE.SphereGeometry(0.11, 32, 24), M(0x6fb6f2, {fuzz: false, rep: [8, 4]}), [-0.92, 0.11, 0.62], [0.4, 0, 0.6], g);
  // 정면 벽, 오른쪽 창 아래: 통기타 (길이 1.0)
  g = item();
  { const gt = new THREE.Group(); gt.position.set(1.15, 0, 0.2); gt.rotation.set(-0.14, 0, 0.05); g.add(gt);
    const body = M(0xf0d2ae, {fuzz: false, rep: [6, 2]});
    cyl(0.19, 0.19, 0.1, body, [0, 0.2, 0], gt, [Math.PI / 2, 0, 0]); cyl(0.145, 0.145, 0.1, body, [0, 0.43, 0], gt, [Math.PI / 2, 0, 0]);
    cyl(0.05, 0.05, 0.102, dark, [0, 0.36, 0], gt, [Math.PI / 2, 0, 0]);
    B(0.05, 0.46, 0.025, dark, [0, 0.76, 0.04], gt, 0.005); B(0.07, 0.16, 0.025, wood, [0, 1.02, 0.04], gt, 0.008); }
  // ----- 오른쪽 벽: 책상 1.2 × 0.6 × 0.73 -----
  g = item();
  B(0.6, 0.03, 1.2, wood, [1.95, 0.715, 1.2], g, 0.008);
  for (const x of [1.69, 2.21]) for (const z of [0.64, 1.76]) B(0.04, 0.7, 0.04, wood, [x, 0.35, z], g, 0.005);
  B(0.5, 0.5, 0.4, cream, [1.97, 0.44, 1.54], g, 0.015);                      // 책상 서랍
  for (const y of [0.3, 0.55]) part(new THREE.SphereGeometry(0.018), M(0xc9a27c, {fuzz: false}), [1.71, y, 1.54], [0, 0, 0], g);
  g = item(); // 모니터 24" + 키보드 + 마우스
  B(0.2, 0.015, 0.22, dark, [2.08, 0.738, 1.15], g, 0.004); B(0.03, 0.12, 0.04, dark, [2.12, 0.8, 1.15], g, 0.004);
  B(0.025, 0.33, 0.55, dark, [2.09, 1.01, 1.15], g, 0.008);
  part(new THREE.PlaneGeometry(0.52, 0.3), M(0xb7c2f2, {fuzz: false, emis: 0.45, rep: [6, 4]}), [2.076, 1.01, 1.15], [0, -Math.PI / 2, 0], g, false);
  B(0.13, 0.02, 0.36, white, [1.84, 0.74, 1.15], g, 0.006); B(0.06, 0.03, 0.1, white, [1.84, 0.745, 1.45], g, 0.012);
  g = item(); // 책상 스탠드, 머그, 연필꽂이, 책 더미
  cyl(0.015, 0.015, 0.5, wood, [2.0, 0.98, 0.75], g);
  part(new THREE.CylinderGeometry(0.1, 0.17, 0.2, 32, 1, true), M(0xfff0e0, {fuzz: false, emis: 0.8, side: THREE.DoubleSide, rep: [10, 2]}), [2.0, 1.3, 0.75], [0, 0, 0], g);
  cyl(0.04, 0.035, 0.095, M(0xf6a9ae, {fuzz: false, rep: [6, 1]}), [1.98, 0.778, 1.66], g);
  cyl(0.035, 0.035, 0.1, M(0x9fd0a8, {fuzz: false, rep: [6, 1]}), [2.14, 0.78, 1.52], g);
  for (let i = 0; i < 4; i++) B(0.006, 0.17, 0.006, M(acc[i], {fuzz: false}), [2.14 + 0.012 * (i - 1.5), 0.85, 1.52 + 0.01 * (i % 2)], g, 0.002, [0.1 * (i - 1.5), 0, 0.08 * (i - 1.5)]);
  books(1.8, 0.73, 0.78, g, 3);
  g = item(); // 의자 (등받이가 길 쪽)
  B(0.45, 0.07, 0.45, M(0xf08a80), [1.24, 0.46, 1.15], g, 0.03); B(0.06, 0.45, 0.42, M(0xf08a80), [1.03, 0.76, 1.15], g, 0.025);
  cyl(0.03, 0.03, 0.38, dark, [1.24, 0.24, 1.15], g); cyl(0.26, 0.28, 0.04, dark, [1.24, 0.03, 1.15], g);
  // 책상 위 벽: 선반 + 컵·책, 메모판, 벽시계
  g = item();
  B(0.22, 0.03, 1.0, wood, [2.14, 1.72, 1.2], g, 0.006);
  [[0.9, 0xf6a9ae], [1.12, 0x9fd0a8], [1.34, 0xf2d24a]].forEach(([z, c]) => cyl(0.045, 0.04, 0.11, M(c, {fuzz: false, rep: [6, 1]}), [2.13, 1.79, z], g));
  for (let i = 0; i < 4; i++) B(0.15, 0.2 + 0.02 * (i % 2), 0.03, M(acc[(i + 3) % 6], {fuzz: false, rep: [1, 2]}), [2.15, 1.835 + 0.01 * (i % 2), 1.5 + i * 0.034], g, 0.004);
  g = item();
  B(0.02, 0.4, 0.55, M(0xf0d2ae, {fuzz: false}), [2.24, 1.38, 1.75], g, 0.004);
  [[1.47, 1.6, 0xf2d24a], [1.42, 1.78, 0xf6a9ae], [1.3, 1.63, 0x9fd0a8], [1.28, 1.86, 0xfbf7f2]].forEach(([y, z, c]) => B(0.004, 0.09, 0.09, M(c, {fuzz: false, rep: [1, 1]}), [2.226, y, z], g, 0.001, [0.1, 0, 0]));
  g = item();
  part(new THREE.CircleGeometry(0.15, 48), white, [2.243, 2.25, 0.6], [0, -Math.PI / 2, 0], g, false);
  B(0.01, 0.1, 0.012, dark, [2.236, 2.29, 0.6], g, 0.002); B(0.01, 0.012, 0.07, dark, [2.236, 2.25, 0.63], g, 0.002);
  // 책가방 (책상과 서랍장 사이)
  g = item(); B(0.17, 0.42, 0.3, M(0x6b74e8), [2.1, 0.21, 2.05], g, 0.06, [0, 0, 0.12]); B(0.05, 0.16, 0.2, M(0x6b74e8), [1.99, 0.14, 2.05], g, 0.02, [0, 0, 0.12]);
  // 서랍장 + 화분 + 책 + 스피커 + 둥근 거울
  g = item();
  B(0.5, 0.85, 1.2, cream, [1.98, 0.425, 2.95], g, 0.03);
  for (const y of [0.22, 0.5, 0.74]) for (const z of [2.65, 3.25]) part(new THREE.SphereGeometry(0.022), M(0xc9a27c, {fuzz: false}), [1.72, y, z], [0, 0, 0], g);
  g = item();
  pot(2.0, 0.85, 3.35, 0.08, g); books(1.98, 0.85, 2.55, g, 2); B(0.12, 0.18, 0.12, dark, [2.02, 0.94, 2.95], g, 0.02);
  g = item();
  part(new THREE.CircleGeometry(0.3, 64), M(0xb7c2f2, {fuzz: false, rough: 0.6, rep: [8, 8]}), [2.24, 1.6, 2.95], [0, -Math.PI / 2, 0], g, false);
  // 오른쪽 앞 모서리: 큰 선인장 화분
  g = item();
  part(new THREE.CylinderGeometry(0.2, 0.16, 0.34, 40), M(0xf08a80, {rep: [10, 2]}), [1.98, 0.17, 0.28], [0, 0, 0], g);
  capsule(0.11, 0.7, [1.98, 0.75, 0.28], [0, 0, 0], g);
  capsule(0.065, 0.26, [1.77, 0.9, 0.28], [0, 0, 0], g);
  capsule(0.06, 0.15, [1.85, 0.74, 0.28], [0, 0, Math.PI / 2], g);
  // 가운데: 러그만
  g = item();
  part(new THREE.CylinderGeometry(1.0, 1.0, 0.012, 64), M(0xf7c3b2, {rep: [8, 8]}), [0, 0.006, 2.1], [0, 0, 0], g, false);
}
const furniture = new URLSearchParams(location.search).get('room') === 'living' ? furnitureLiving : furnitureMy;

furniture();
// 가구별 중심을 기준점으로 (떠오르고 돌 때)
const furn = items.map((g, i) => {
  const c = new THREE.Box3().setFromObject(g).getCenter(new THREE.Vector3());
  g.children.forEach(ch => ch.position.sub(c)); g.position.copy(c);
  const d = c.distanceTo(TP);
  const r = [rnd(), rnd(), rnd()];
  return {g, c, d, td: T_BREAK + 0.8 + c.z * 0.75 + r[0] * 0.4 /* 정면 벽 쪽부터 차례로 */, dur: 5 + r[1] * 2, tgt: flyTarget(r), ts: 2.2 + rnd() * 1.2, h: 0.35 + rnd() * 0.5, rot: [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 0.5], ph: rnd() * 6, green: false};
});
{ const rug = furn[furn.length - 1]; rug.h = 0.04; rug.rot = [0, 0.2, 0]; rug.td = T_BREAK + 2.6; } // 러그는 바닥에서 살짝만, 늦게 출발

// ---------- 창밖 (장면 2 동안만) ----------
const outside = new THREE.Group(); outside.visible = false; // 이전 창밖 도시 (지금은 안 씀)
{
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), greyMat(60, 40)); ground.rotation.x = -Math.PI / 2; ground.position.set(0, -0.002, -20.3); ground.receiveShadow = true; outside.add(ground);
  for (let i = 0; i < 16; i++) {
    const x = -14 + rnd() * 28, z = -16 - rnd() * 16, w = 1.5 + rnd() * 3, h = 2 + rnd() * 4, d = 1.5 + rnd() * 3;
    part(new THREE.BoxGeometry(w, h, d), greyMat(Math.round(w * 2), Math.round(h * 2)), [x, h / 2, z], [0, 0, 0], outside, false);
  }
  const skyT = canvasTex(256, (g, s) => { const gr = g.createLinearGradient(0, 0, 0, s); gr.addColorStop(0, '#e9e9e9'); gr.addColorStop(1, '#ffffff'); g.fillStyle = gr; g.fillRect(0, 0, s, s); });
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(120, 50), new THREE.MeshBasicMaterial({map: skyT})); sky.position.set(0, 18, -40); outside.add(sky);
}
// 투사 안 되는 3m 위
const maskM = new THREE.MeshBasicMaterial({color: 0x141414});
{
  const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), maskM); f.position.set(0, 13, 0.02); scene.add(f);
  [-1, 1].forEach(s => { const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), maskM); p.rotation.y = -s * Math.PI / 2; p.position.set(s * 2.26, 13, 2); scene.add(p); });
}

// ---------- 복도 (정면 벽 너머, 장면 3부터) ----------
const corridor = new THREE.Group(); scene.add(corridor); // 처음부터 창 너머 = 이 복도
const cblocks = [], greyCorr = colM(0xf7f0e6, {fuzz: false, rough: 0.7, rep: [2, 2], room: 0}); // 햇빛 드는 흰 복도
const bars = [];
{
  // 복도도 처음엔 회색. 초록 물결이 그 z에 닿으면 바뀜
  const greyCorr2 = colM(0xf7f0e6, {fuzz: false, rough: 0.7, rep: [1, 1], room: 0}); 
  const cb4 = (x, y, z, sx, sy, sz, ax) => { if (rnd() < 0.5) return cb(x, y, z, sx, sy, sz);
    for (const i of [-1, 1]) for (const j of [-1, 1]) { const p = [x, y, z], q = [sx, sy, sz]; p[ax[0]] += i * q[ax[0]] / 4; p[ax[1]] += j * q[ax[1]] / 4; q[ax[0]] /= 2; q[ax[1]] /= 2; cb(...p, ...q, [0, 0, 0], true); } };
  const cb = (x, y, z, sx, sy, sz, rot = [0, 0, 0], small = false) => { const m = part(new THREE.BoxGeometry(sx, sy, sz), small ? greyCorr2 : greyCorr, [x, y, z], rot, corridor); m.userData.cyber = small ? cyberBlock : cyberCorr; m.castShadow = false; cblocks.push({m, tf: tfOf(z) + 0.45 * (0.5 + 0.5 * Math.sin(x * 2.7 + y * 3.3 + z * 0.9)) + 0.4 * rnd(), green: false, small, base: m.position.clone(), rot,
      n: Math.abs(x) > 2.5 ? [-Math.sign(x), 0] : y < 0 ? [0, 1] : y > 3.2 ? [0, -1] : [0, 0], r: [rnd(), rnd(), rnd(), rnd()]}); return m; };
  for (let z = 0; z > -36; z -= 0.5) {
    const zc = z - 0.25;
    for (const s of [-1, 1]) for (let y = 0.25; y < 3; y += 0.5) cb4(s * 2.75, y, zc, 1, 0.5, 0.5, [1, 2]);
    for (let x = -2; x <= 2; x += 0.5) { cb4(x, -0.25, zc, 0.5, 0.5, 0.5, [0, 2]); cb4(x, 3.25, zc, 0.5, 0.5, 0.5, [0, 2]); }
  }
  const bar = (geo, pos, base) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: new THREE.Color(...base), toneMapped: false})); m.position.set(...pos); corridor.add(m); bars.push({m, base, ph: rnd() * 6, tf: tfOf(pos[2])}); };
  for (let z = -1.5; z > -36; z -= 3) { // 아치 갈비: 기둥 + 모서리 경사 + 상인방
    
    cb(0, 2.85, z, 3.2, 0.3, 0.3);
    
  }
  for (let z = -0.75; z > -36; z -= 1.5) bar(new THREE.BoxGeometry(3.4, 0.03, 0.07), [0, 2.97, z], [0.7, 3.2, 1.0]);

}

// ---------- 터치 표시, 손, 빛 고리 ----------
const sign = (() => {
  const t = canvasTex(512, (g, s) => {
    const cx = 256, cy = 200;
    g.fillStyle = 'rgba(25,25,25,.9)'; g.beginPath(); g.roundRect(20, 0, 472, 512, 60); g.fill();
    const gr = g.createRadialGradient(cx, cy, 0, cx, cy, 220); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
    g.strokeStyle = '#fff'; [[150, 0.7, 5], [185, 0.35, 3]].forEach(([r, a, w]) => { g.globalAlpha = a; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); });
    g.globalAlpha = 1; g.fillStyle = '#fff'; g.shadowColor = '#fff'; g.shadowBlur = 24;
    g.beginPath(); g.roundRect(188, 190, 140, 120, 42); g.fill();
    [[192, 92, 30, 130], [229, 72, 30, 150], [266, 82, 30, 140], [301, 114, 27, 110]].forEach(([x, y, w, h]) => { g.beginPath(); g.roundRect(x, y, w, h, 15); g.fill(); });
    g.save(); g.translate(200, 285); g.rotate(-0.9); g.beginPath(); g.roundRect(-16, -100, 32, 100, 16); g.fill(); g.restore();
    const star = (x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.quadraticCurveTo(x, y, x + r, y); g.quadraticCurveTo(x, y, x, y + r); g.quadraticCurveTo(x, y, x - r, y); g.quadraticCurveTo(x, y, x, y - r); g.fill(); };
    star(70, 90, 26); star(445, 70, 20); star(455, 300, 30); star(60, 320, 16); star(400, 165, 12);
    g.font = '900 80px "Arial Black", Arial, sans-serif'; g.textAlign = 'center'; g.shadowBlur = 18; g.fillText('TOUCH ME!', cx, 470);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 0.75), new THREE.MeshBasicMaterial({map: t, transparent: true, depthWrite: false, toneMapped: false, color: new THREE.Color(2.4, 2.1, 1.4)}));
  m.position.set(0, 1.16, 0.035); scene.add(m); return m;
})();
// 체험자 손 (영상 설명용. 실제 설치에서는 진짜 손)
const hand = new THREE.Group(); scene.add(hand);
{
  const skin = new THREE.MeshStandardMaterial({color: 0xa8775a, roughness: 0.7});
  const add = (geo, pos, rot = [0, 0, 0]) => { const m = new THREE.Mesh(geo, skin); m.position.set(...pos); m.rotation.set(...rot); hand.add(m); };
  add(rbox(0.09, 0.1, 0.03, 0.012), [0, 0, 0]);
  [[-0.032, 0.075, 0.07], [-0.011, 0.085, 0.085], [0.011, 0.08, 0.08], [0.032, 0.07, 0.06]].forEach(([x, y, h]) => add(rbox(0.019, h, 0.019, 0.009), [x, y, 0]));
  add(rbox(0.022, 0.06, 0.02, 0.01), [-0.055, -0.01, 0.005], [0, 0, 0.7]);
  // 팔: 손목에서 몸 쪽(오른쪽 아래, 체험자 방향)으로
  const dir = new THREE.Vector3(0.35, -0.6, 0.7).normalize(), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.45, 16), skin);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); arm.position.copy(dir).multiplyScalar(0.24).add(new THREE.Vector3(0, -0.04, 0)); hand.add(arm);
  hand.scale.setScalar(1.3); // 영상에서 읽히도록 살짝 크게
}
const HAND0 = new THREE.Vector3(0.3, -0.6, -0.25) /* 눈 기준 오른쪽 아래 */, HAND1 = new THREE.Vector3(0.02, 1.22, 0.06);
const rings = [];
function ring(t0, pos, maxR, dur, col, op) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.985, 1.0, 128), new THREE.MeshBasicMaterial({color: new THREE.Color(...col), transparent: true, toneMapped: false, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide}));
  m.position.copy(pos); scene.add(m); rings.push({m, t0, maxR, dur, op});
}
[0, 0.25, 0.5].forEach(k => ring(T_TOUCH + k, new THREE.Vector3(0, 1.24, 0.05), 1.6, 1.3, [2.4, 2.1, 1.4], 0.8));
const glowT = glowTex('rgba(255,255,255,1)', 'rgba(255,255,255,.4)');
const glow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true}));
glow.position.set(0, 1.24, 0.1); scene.add(glow);

// ---------- 빛 ----------
const hemi = new THREE.HemisphereLight(0xfff4ee, 0xe8a898, 1.05); scene.add(hemi);
const fill = new THREE.DirectionalLight(0xffffff, 0.3); fill.position.set(-2, 4, 6); scene.add(fill);
const sunDir = new THREE.Vector3(1, -5, 6.2).normalize();
const sun = new THREE.DirectionalLight(0xfff0dc, 5.0);
sun.target.position.set(0, 0, 2.2); sun.position.copy(sun.target.position).addScaledVector(sunDir, -14); scene.add(sun.target);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 40}); sun.shadow.bias = -0.0004; sun.shadow.radius = 4; scene.add(sun);
const ghemi = new THREE.HemisphereLight(0x3cff70, 0x000000, 0); scene.add(ghemi);
const gtop = new THREE.DirectionalLight(0x9cffb8, 0); gtop.position.set(1, 6, 4); scene.add(gtop);
const gpts = [-2, -8, -16].map(z => { const p = new THREE.PointLight(0x55ff80, 0, 9, 2); p.position.set(0, 2.4, z); scene.add(p); return p; });
// 창으로 드는 빛줄기
const beams = (() => {
  const k = 6.2 / 5, c = [], proj = (x, y) => [x + y / 5, 0, y * k], [y0, y1] = WY;
  for (const [x0, x1] of WINS) for (const [a, b] of [[[x0, y1], [x1, y1]], [[x0, y0], [x1, y0]], [[x0, y0], [x0, y1]], [[x1, y0], [x1, y1]]]) {
    const A = [a[0], a[1], 0], Bv = [b[0], b[1], 0], A2 = proj(...a), B2 = proj(...b); c.push(...A, ...Bv, ...B2, ...A, ...B2, ...A2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(c, 3));
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({color: 0xfff1dc, transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide})); scene.add(m); return m;
})();
const bgGrey = new THREE.Color(0x141414), bgBlack = new THREE.Color(0x000000);
scene.fog = new THREE.FogExp2(0x000000, 0);

// ---------- 시간 t의 상태 ----------
// 소실점에서 시작해 다가오는 초록 빛 (물결 앞머리를 따라 움직이는 빛 + 복도 끝 빛)
const vpGlow = new THREE.Sprite(new THREE.SpriteMaterial({map: glowT, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, transparent: true, color: 0x000000}));
vpGlow.position.copy(VP); vpGlow.scale.setScalar(9); scene.add(vpGlow);
const frontLight = new THREE.PointLight(0x55ff80, 0, 8, 1.5); scene.add(frontLight);
const tmpV = new THREE.Vector3(), tmpW = new THREE.Vector3();
// 초록 물결 앞머리의 z (시각 t)
const frontZ = t => t < T_G0 ? Z_FAR : t < T_G0 + 2.5 ? Z_FAR - Z_FAR * (t - T_G0) / 2.5 : Math.min(4.5, (t - T_G0 - 2.5) / 0.4);

function update(t) {
  uT.value = t; uGridR.value = t < T_BREAK - 0.3 ? 0 : 1.3 * (t - T_BREAK + 0.3) + 6 * ss(T_BREAK + 1.5, T_BREAK + 4.5, t);
  const calmK = ss(T_CALM, T_SETTLED, t), tt = t - T_TOUCH;
  const fade = Math.max(0.001, 1 - ss(T_SETTLED - 1, T_SETTLED + 1.5, t)); // 날아간 조각은 마지막에 사라짐
  // 블록: 울렁임(동심원) → 분해되어 소실점으로 / 남은 것은 초록이 되면 천천히 두둥실 → 가라앉음
  for (const b of blocks) {
    const r = b.r;
    let off = 0;
    if (tt > 0 && !RESET) { // 초기화 때는 터치 물결 없음
      const t2 = Math.max(0, tt - 0.8), t3 = Math.max(0, tt - 1.5);
      const R1 = 0.8 * tt + 0.22 * tt * tt, R2 = 1.4 * t2 + 0.3 * t2 * t2, R3 = 2.4 * t3;
      const ringW = 0.3 * (1 + 0.12 * b.d);
      off = 0.09 * gauss(b.d - R1, ringW) * ss(0, 0.5, tt) + 0.22 * gauss(b.d - R2, ringW) * ss(0, 0.4, t2) + 0.4 * gauss(b.d - R3, ringW * 1.25) * ss(0, 0.4, t3)
        - (0.05 + 0.2 * ss(0.8, 2.2, tt)) * gauss(b.d, 0.7) * ss(0, 0.8, tt)
        + 0.12 * Math.sin(4 * b.d - 4.5 * t) * ss(3.3, 4.2, t);
      off *= 1 - ss(T_G0 + 2, T_G0 + 3.5, t); // 초록이 될 무렵 울렁임은 잦아듦
      const step = b.kind === 'front' ? 0.04 : 0.06;
      off = Math.round(off / step) * step;
      if (b.kind === 'front') off = Math.max(off, -0.24);
    }
    if (b.fly && t > b.td) { // 분해되어 소실점으로
      const a = Math.min(1, (t - b.td) / b.dur);
      tmpW.copy(b.base).addScaledVector(b.n, off);
      flyPos(b.m.position, tmpW, b.tgt, a, b.td * 1.6);
      const sp = (t - b.td) * 0.35;
      b.m.rotation.set(sp * (r[3] - 0.5) * 2, sp * (r[4] - 0.5) * 2, sp * (r[5] - 0.5) * 2);
      const deep = b.kind === 'front' ? 1 : 1 - 0.75 * ss(b.td, b.td + 0.8, t); // 1m 깊이 블록은 정육면체로
      b.m.scale.set((b.kind === 'side' ? deep : 1) * fade, (b.kind === 'floor' ? deep : 1) * fade, fade);
    } else {
      const tf = tfOf(b.base.z) + b.gj;
      const J = ss(tf, tf + 1.5, t) * (1 - calmK), big = r[3] < 0.1 ? 1 : 0;
      off += J * (b.pv ? 1 : 0.3) * (0.12 + 0.45 * big) * (Math.sin(t * (0.6 + r[0] * 0.7) + r[1] * 6) * 0.6 + Math.sin(t * (1.0 + r[2] * 0.8) + r[4] * 6) * 0.4 + 0.6 * big);
      const rk = J * (b.pv ? 1 : 0.3) * (0.04 + 0.35 * big);
      b.m.rotation.set(rk * Math.sin(t * (0.5 + r[0] * 0.5) + r[0] * 9), rk * Math.sin(t * (0.6 + r[1] * 0.5) + r[1] * 9), rk * Math.sin(t * (0.4 + r[2] * 0.5) + r[2] * 9));
      const deep = 1;
      off += (1 - deep) * 0.5;
      b.m.position.copy(b.base).addScaledVector(b.n, off);
      if (b.pv && rk > 1e-4) b.m.position.sub(b.pv).applyEuler(b.m.rotation).add(b.pv); // 덩어리 중심으로 함께 회전
      b.m.scale.set(b.kind === 'side' ? deep : 1, b.kind === 'floor' ? deep : 1, 1);
    }
    const g = t >= tfOf(b.m.position.z) + b.gj + 0.75; if (g !== b.green) { setLook(b.m, g); b.green = g; } // 지금 있는 자리에 물결이 닿으면 초록
  }
  for (const c of cblocks) {
    const g = t >= c.tf + 0.75; if (g !== c.green) { setLook(c.m, g); c.green = g; }
    const J = ss(c.tf, c.tf + 1.2, t) * (1 - calmK);
    if (J > 0.001 || c.moved) {
      const big = c.r[3] < 0.12 ? 1 : 0, o = J * (c.small ? 0.3 : 1) * (0.1 + 0.4 * big) * (0.6 * Math.sin(t * (0.6 + c.r[0] * 0.7) + c.r[1] * 6) + 0.5 + 0.5 * big), rk = J * (c.small ? 0.3 : 1) * (0.04 + 0.35 * big);
      c.m.position.set(c.base.x + c.n[0] * o, c.base.y + c.n[1] * o, c.base.z);
      c.m.rotation.set(c.rot[0] + rk * Math.sin(t * 0.7 + c.r[0] * 9), c.rot[1] + rk * Math.sin(t * 0.6 + c.r[1] * 9), c.rot[2] + rk * Math.sin(t * 0.5 + c.r[2] * 9));
      c.moved = J > 0.001;
    }
  }
  { // 창틀: 정면 벽이 열릴 때 함께 날아감
    const a = Math.min(1, Math.max(0, t - T_BREAK - 0.5) / 7);
    flyPos(frames.position, tmpW.set(0, 0, 0), tmpV.set(0, 0.3, -30), a, 1);
    frames.rotation.set(0.25 * a, 0.2 * a, -0.2 * a); frames.scale.setScalar(fade);
    const g = t >= tfOf(frames.position.z - 0.15) + 1.2; if (g !== frames.userData.green) { setLook(frames, g); frames.userData.green = g; }
  }
  // 가구: 두둥실 떠오름 → 소실점으로 날아감
  for (const f of furn) {
    const k = ss(f.ts, f.ts + 3, t);
    tmpW.set(f.c.x, f.c.y + k * f.h + 0.05 * Math.sin(t * 1.4 + f.ph) * k, f.c.z);
    const a = Math.min(1, Math.max(0, t - f.td) / f.dur);
    flyPos(f.g.position, tmpW, f.tgt, a, f.ph);
    const sp = Math.max(0, t - f.td) * 0.25;
    f.g.rotation.set(k * f.rot[0] + sp * f.rot[0], k * f.rot[1] + sp * f.rot[1] * 1.5, k * f.rot[2] + sp * f.rot[2]);
    f.g.scale.setScalar(fade);
    const g = t >= tfOf(f.g.position.z) + 1.2; if (g !== f.green) { setLook(f.g, g); f.green = g; }
  }
  // 표시·손·고리
  sign.material.opacity = t < T_TOUCH ? 0.7 + 0.3 * Math.sin(t * 7) : 1 - ss(T_TOUCH, T_TOUCH + 0.8, t);
  sign.visible = t < T_TOUCH + 0.9;
  // 카메라: 체험자 눈. 벽 앞까지 걸어가 터치 → 물러나서 변화를 봄 → 마지막엔 복도 쪽으로 천천히
  const fwd = ss(T_SETTLED, DUR, t);
  cam.position.set(0.04 * Math.sin(t * 0.7) + 0.1 * ss(0.2, 1.35, t) * (1 - ss(1.9, 4.6, t)), 1.6 + 0.01 * Math.sin(t * 1.1), 3.7 - 2.6 * ss(0.2, 1.35, t) + 2.6 * ss(1.9, 4.6, t) - 0.9 * fwd);
  cam.lookAt(new THREE.Vector3(0, 1.3, 0).lerp(new THREE.Vector3(0, 1.5, -20), ss(T_BREAK + 1, T_G0 + 3, t)));
  const hk = ss(0.6, T_TOUCH, t) * (1 - ss(T_TOUCH + 0.4, T_TOUCH + 1.1, t));
  hand.visible = hk > 0.001;
  hand.position.copy(cam.position).add(HAND0).lerp(HAND1, hk); hand.rotation.set(-0.3 * (1 - hk), 0, -0.25 * (1 - hk));
  if (RESET) { hand.visible = false; rings.forEach(g => g.m.visible = false); }
  else for (const g of rings) { const k = (t - g.t0) / g.dur; g.m.visible = k > 0 && k < 1; if (g.m.visible) { g.m.scale.setScalar(0.05 + g.maxR * Math.pow(k, 0.7)); g.m.material.opacity = g.op * (1 - k); } }
  const gw1 = gauss(t - T_TOUCH, 0.35);
  glow.material.color.setRGB(1.2 * gw1, 1.1 * gw1, 0.7 * gw1); if (RESET) glow.visible = false; glow.scale.setScalar(0.6 * gw1 + 0.001);
  // 세계 전환
  const breakK = ss(T_BREAK, T_BREAK + 1.5, t);              // 벽이 열리며 회색 복도가 드러남
  const greenK = ss(T_G0, T_G0 + 0.6, t);                     // 초록 물결 시작
  const darkK = ss(T_G0 + 2.2, T_G0 + 4.0, t);                // 방까지 초록 → 어둡게
  scene.background = bgGrey.clone().lerp(bgBlack, darkK); maskM.color.copy(scene.background);
  const fz = frontZ(t), frontOn = greenK * (1 - ss(T_G0 + 3.6, T_G0 + 4.6, t));
  frontLight.position.set(0, 1.8, fz - 1.2); frontLight.intensity = 4 * frontOn;
  { const sunK = 1 - greenK, gk = greenK * (1 - 0.5 * calmK); vpGlow.material.color.setRGB(1.4 * sunK + 0.2 * gk, 1.3 * sunK + 1.3 * gk, 1.1 * sunK + 0.45 * gk); vpGlow.scale.setScalar(9 + 5 * sunK); }
  beams.material.opacity = 0.05 * (1 - breakK);
  sun.intensity = 5.0 * (1 - breakK * 0.4) * (1 - darkK); hemi.intensity = 1.05 * (1 - darkK) + 0.05; fill.intensity = 0.3 * (1 - darkK);
  ghemi.intensity = 0.1 * darkK; gtop.intensity = 0.3 * darkK;
  gpts.forEach(p => { const g = ss(tfOf(p.position.z), tfOf(p.position.z) + 0.5, t); p.color.setRGB(1 - 0.67 * g, 0.95 + 0.05 * g, 0.85 - 0.35 * g); p.intensity = (6 * (1 - g) + 2 * g) * (1 - 0.4 * calmK); });
  scene.fog.color.setRGB(1.0, 0.97, 0.92).lerp(bgBlack, greenK); // 햇빛 안개 → 초록 물결이 오면 어둠
  scene.fog.density = 0.03 + 0.02 * darkK;
  renderer.toneMappingExposure = 1.15 - 0.15 * darkK;
  const flashy = ss(T_G0 + 2.5, T_G0 + 3.5, t) * (1 - calmK);
  bloom.strength = 0.35 + 0.35 * greenK + 0.3 * flashy; bloom.threshold = 0.98 - 0.63 * darkK; // 회색 면이 남아 있는 동안은 번지지 않게 bloom.radius = 0.4 + 0.2 * flashy;
  for (const b of bars) { // 물결이 닿으면 켜짐. 화려할 땐 깜빡, 차분할 땐 고르게
    const on = ss(b.tf, b.tf + 0.3, t), flick = Math.sin(t * 9 + b.ph * 3) > -0.1 ? 1 : 0.2;
    const f = on * (flashy * flick * 1.3 + (1 - flashy) * 1.0);
    const pre = 1 - ss(b.tf - 0.3, b.tf, t), w = 2.0 * pre; // 물결 전: 흰 햇빛 띠
    b.m.visible = pre + on > 0.01;
    b.m.material.color.setRGB(b.base[0] * f + w, b.base[1] * f + w * 0.97, b.base[2] * f + w * 0.9);
  }
}
scene.remove(hand);
sign.material.map = canvasTex(1024, g => { g.scale(2, 2); SIGNS[7].draw(g, false); }); sign.material.color.setRGB(0.95, 0.95, 0.95); sign.material.toneMapped = true;
return {scene, update, DUR, exposure: () => renderer.toneMappingExposure, setReset(v) { RESET = v; if (!v) glow.visible = true; }};
}

// 초록 그리드 공간의 인터랙션 (바닥 지형, 벽 터치, 떠다니는 도형)
export function makeInteraction() {
const W = 16, H = 9, MODE = 'objects';
let objK = 0;
const scene = new THREE.Scene(); scene.background = new THREE.Color(0x000000);
const cam = new THREE.PerspectiveCamera(62, W / H, 0.05, 200);
const ss = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const gauss = (x, w) => Math.exp(-((x / w) ** 2));
let seed = 11;
const rnd = () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
// ---------- 그리드 셰이더: 블록 모서리 + 잔격자, 거리·깊이에 따라 어둡고 가늘게 ----------
const uEye = {value: new THREE.Vector3()};
const uFeet = {value: new THREE.Vector2(0, 9)}, uIce = {value: new URLSearchParams(location.search).get('grid') === 'ice' ? 1 : new URLSearchParams(location.search).get('grid') === 'blueprint' ? 2 : (new URLSearchParams(location.search).get('grid') || 'neon') === 'neon' ? 3 : 0}, uZ = {value: 0}, uRefl = {value: 0}, tRefl = {value: null}, uRes = {value: new THREE.Vector2(1, 1)}, uGain = {value: 0.72}, uSink = {value: 0}, uRain = {value: new URLSearchParams(location.search).get('grid') === 'rainbow' ? 1 : 0};
const gridMat = new THREE.ShaderMaterial({
  uniforms: {uEye, uCell: {value: 0.125}, uFeet, uGain, uSink, uRain, uIce, uZ, uRefl, tRefl, uRes},
  vertexShader: `
    attribute float aGlow;
    varying vec3 vL, vS, vW, vN, vNL; varying float vGlow;
    void main() {
      vGlow = aGlow;
      mat4 im = instanceMatrix;
      vL = position; vNL = normal;
      vS = vec3(length(im[0].xyz), length(im[1].xyz), length(im[2].xyz));
      vec4 w = modelMatrix * im * vec4(position, 1.0); vW = w.xyz;
      vN = normalize(mat3(im) * (normal / (vS * vS)));
      gl_Position = projectionMatrix * viewMatrix * w;
    }`,
  fragmentShader: `
    uniform vec3 uEye; uniform float uCell, uGain, uSink, uRain, uIce, uZ, uRefl; uniform sampler2D tRefl; uniform vec2 uRes; uniform vec2 uFeet;
    vec3 hsv(float h, float s, float v) { vec3 p = abs(fract(vec3(h) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return v * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), s); }
    varying vec3 vL, vS, vW, vN, vNL; varying float vGlow;
    void main() {
      if (uRefl > 0.5 && vW.y > uSink - 0.01) discard; /* 반사용 렌더: 바닥 아래였던 부분은 그리지 않음 */ vec3 d = (0.5 - abs(vL)) * vS;                          // 각 면까지 거리(m)
      float mn = min(d.x, min(d.y, d.z)), mx = max(d.x, max(d.y, d.z));
      float edge = d.x + d.y + d.z - mn - mx;                 // 가까운 모서리까지
      vec3 q = (0.5 - vL) * vS;                               // 위·바깥 모서리 기준 잔격자
      vec3 an = abs(vNL);
      vec2 uv = an.x > 0.5 ? q.yz : an.y > 0.5 ? q.xz : q.xy;
      vec2 gq = abs(fract(uv / uCell - 0.5) - 0.5) * uCell;
      float grid = min(gq.x, gq.y);
      float dist = length(vW - uEye);
      float k = clamp(max(smoothstep(1.2, 18.0, dist), 0.4 * smoothstep(0.0, 1.6, uSink - vW.y)), 0.0, 1.0);
      float we = mix(0.0029, 0.0009, k), wg = we * 0.55;        // 선 굵기(m): 멀고 깊을수록 가늘게
      float ae = fwidth(edge), ag = fwidth(grid);
      float le = 1.0 - smoothstep(we - ae, we + ae, edge);
      float lg = 1.0 - smoothstep(wg - ag, wg + ag, grid);
      float line = max(le, 0.55 * lg);
      float bright = mix(1.0, 0.06, pow(k, 0.8));             // 빛: 멀고 깊을수록 약하게
      float shade = vN.y > 0.5 ? 1.0 : vN.y < -0.5 ? 0.12 : abs(vN.x) > 0.5 ? 0.5 : 0.2;
      vec3 face = vec3(0.003, 0.03, 0.008) * shade * mix(1.0, 0.15, k);
      vec3 col = vec3(0.2, 1.8, 0.1) * bright;
      if (uRain > 0.5) { col = hsv(fract(0.45 - dist * 0.05), 0.85, 1.7) * mix(1.0, 0.45, pow(k, 0.8)); face = col * 0.012 * shade; }
      // 터치 빛: 블록 면 전체가 켜짐 (가장자리가 조금 더 밝게)
      float dk = max(0.0, -vGlow), g = max(0.0, vGlow) * mix(1.0, 0.5, k);
      face += vec3(0.09, 0.65, 0.23) * g * (0.75 + 0.25 * shade) * (1.0 + 0.6 * smoothstep(0.06, 0.0, edge));
      col *= 1.0 + 1.2 * g;
      float kd = mix(1.0, 0.45, smoothstep(0.15, 1.1, uSink - vW.y));              // 깊을수록 조금 어둡게
      face += vec3(0.01, 0.3, 0.04) * exp(-edge / 0.016) * 0.28 * bright;
      face += vec3(0.001, 0.04, 0.006) * (1.0 - smoothstep(0.0, 2.4, vW.y - uSink)) * step(abs(vN.y), 0.5) * mix(1.0, 0.15, k); // 벽 아래쪽이 은은하게 밝음 // 선 주변의 은은한 빛
      float nf = 0.0;
      face += vec3(0.02, 0.2, 0.07) * nf; col *= 1.0 + 1.4 * nf;
      if (uIce > 2.5) { // 시안 ?grid=neon — 검은 유광 면 + 민트빛 초록 선. 1m 선은 굵고 빛나며, 교차점에 점, 바닥에 빛이 비침
        vec3 an2 = abs(vNL), wc = vW - vec3(0.5, uSink, uZ), gc = vec3(0.12, 1.0, 0.42);
        vec2 wu = an2.x > 0.5 ? wc.yz : an2.y > 0.5 ? wc.xz : wc.xy, mj = abs(fract(wu + 0.5) - 0.5);
        float dM = min(mj.x, mj.y), aM = fwidth(dM), aE = fwidth(edge), far = mix(1.0, 0.12, pow(k, 0.8)), hW = vW.y - uSink, sx = 2.25 - abs(vW.x);
        float wM = mix(0.006, 0.0014, k), wm = mix(0.0015, 0.0007, k), top = step(0.5, vN.y), side = step(abs(vN.y), 0.5);
        float lM = 1.0 - smoothstep(wM - aM, wM + aM, dM), lm = 1.0 - smoothstep(wm - aE, wm + aE, edge);
        float pt = 1.0 - smoothstep(0.0035, 0.0065, length(vec2(edge, mx)));
        float deep = max(smoothstep(0.0, 1.2, -hW), smoothstep(0.02, 0.7, abs(vW.x) - 2.25));
        float bz = abs(fract((vW.z - uZ + 1.3) / 3.0 + 0.5) - 0.5) * 3.0;
        vec3 fill = vec3(0.0004, 0.004, 0.002) * shade;
        fill += gc * 0.012 * (1.0 - smoothstep(0.0, 1.4, hW)) * side * step(0.0, hW);                       // 벽 아래쪽
        fill += gc * top * (0.035 * exp(-dM / 0.1) + 0.02 * exp(-sx / 0.6)); // 유광 바닥에 비친 빛
        fill += gc * 0.03 * side * step(hW, 0.0);                                                   // 우물 벽면
        fill *= mix(1.0, 0.15, deep) * mix(1.0, 0.2, k);
        fill += gc * 0.07 * g * (0.4 + 0.6 * shade);
        vec3 lc = gc * 1.35 * far * mix(1.0, 0.45, deep);
        face = fill + lc * (0.35 * lm + 1.2 * pt + 0.22 * exp(-dM / 0.014) + 0.035 * exp(-dM / 0.05) + 0.03 * exp(-edge / 0.008));
        if (top > 0.5 && uRefl < 0.5) { // 유광 바닥: 뒤집어 그린 공간을 화면 좌표로 읽어 비춤 (세로로 살짝 번지게)
          vec2 su = gl_FragCoord.xy / uRes; vec3 rf = vec3(0.0);
          for (int i = -4; i <= 4; i++) for (int j = -1; j <= 1; j++) rf += texture2D(tRefl, su + vec2(float(j) * 0.005, float(i) * 0.005)).rgb * (1.0 - abs(float(i)) * 0.2) * (j == 0 ? 1.0 : 0.6);
          float fr = mix(0.35, 1.0, pow(1.0 - abs(normalize(uEye - vW).y), 2.0));
          face += rf / 11.0 * fr * 1.5 * (1.0 - smoothstep(0.0, 0.3, abs(hW)));
        }
        { // 발밑에 비친 나: 정확하지 않고 흐릿한 밝은 얼룩 (가장자리가 일렁임)
          vec2 pf = vW.xz - uFeet; pf += 0.05 * vec2(sin(vW.z * 23.0 + uFeet.x * 9.0), sin(vW.x * 19.0 + uFeet.y * 9.0));
          float rr = length(pf * vec2(1.0, 1.25)), me = 0.7 * exp(-rr * rr / 0.14) + 0.3 * exp(-rr * rr / 0.55);
          face += vec3(0.5, 0.75, 0.6) * 0.3 * me * top * (1.0 - smoothstep(0.0, 0.3, abs(hW)));
        }
        col = lc * 1.8 * (1.0 + 1.5 * g); line = lM;
      } else if (uIce > 1.5) { // 시안 ?grid=blueprint — 굵은 1m 선 + 옅은 0.25m 선 + 교차점 점·꺾쇠, 아래로 갈수록 밝아지는 파란 그라데이션
        vec3 an2 = abs(vNL), wc = vW - vec3(0.5, uSink, uZ);
        vec2 wu = an2.x > 0.5 ? wc.yz : an2.y > 0.5 ? wc.xz : wc.xy, mj = abs(fract(wu + 0.5) - 0.5);
        float dM = min(mj.x, mj.y), aM = fwidth(dM), aE = fwidth(edge), far = mix(1.0, 0.12, pow(k, 0.8)), hW = vW.y - uSink;
        float wM = mix(0.004, 0.0012, k), wm = mix(0.0016, 0.0007, k);
        float lM = 1.0 - smoothstep(wM - aM, wM + aM, dM), lm = 1.0 - smoothstep(wm - aE, wm + aE, edge);
        float pt = 1.0 - smoothstep(0.007, 0.011, length(vec2(edge, mx)));
        float br = (1.0 - smoothstep(0.003, 0.006, abs(max(mj.x, mj.y) - 0.035)));
        float gy = 1.0 - smoothstep(-0.2, 2.4, hW);
        vec3 fill = mix(vec3(0.006, 0.008, 0.035), vec3(0.05, 0.04, 0.36), smoothstep(0.0, 0.55, gy));
        fill = mix(fill, vec3(0.05, 0.28, 1.1), smoothstep(0.5, 1.0, gy));
        if (vN.y > 0.5) fill = vec3(0.05, 0.12, 0.6);
        float deep = max(smoothstep(0.0, 1.1, -hW), smoothstep(0.02, 0.7, abs(vW.x) - 2.25)); // 꺼진 바닥·물러난 벽은 깊을수록 어둡게
        fill = mix(fill, vec3(0.004, 0.005, 0.03), deep);
        fill *= mix(1.0, 0.2, k) * (0.55 + 0.45 * shade);
        fill += vec3(0.1, 0.3, 0.9) * g * 0.5;
        vec3 lc = mix(vec3(0.3, 0.42, 1.7), vec3(0.5, 1.2, 1.9), smoothstep(0.6, 1.0, gy)) * far * mix(1.0, 0.45, deep);
        face = fill + lc * (0.55 * lm + 1.6 * pt + 0.9 * br);
        face += lc * (0.4 * exp(-dM / 0.02) + 0.12 * exp(-dM / 0.07) + 0.1 * exp(-edge / 0.012)); // 선이 빛나 보이게 번짐
        col = lc * 2.3 * (1.0 + g); line = lM;
      } else if (uIce > 0.5) {
        float wI = mix(0.0046, 0.0008, k), aI = fwidth(edge), hW = vW.y - uSink, sx = 2.25 - abs(vW.x), far = mix(1.0, 0.15, k);
        float top = step(0.5, vN.y) * step(abs(hW), 0.07), side = step(abs(vN.y), 0.5) * step(0.0, hW);
        line = 1.0 - smoothstep(wI - aI, wI + aI, edge);                                   // 잔격자 없이 블록 선만
        col = vec3(0.95, 1.15, 1.6) * mix(1.0, 0.1, pow(k, 0.8)) * (1.0 + 0.8 * g);
        face = vec3(0.001, 0.004, 0.014) * shade * far;
        face += vec3(0.08, 0.3, 1.0) * exp(-edge / 0.011) * 0.1 * far;                    // 선 주변 파란 빛
        face += vec3(0.03, 0.14, 0.55) * (1.0 - smoothstep(0.0, 1.6, hW)) * side * far * 0.22; // 벽 아래쪽 그라데이션
        face += (vec3(0.4, 0.65, 1.3) * exp(-sx / 0.05) + vec3(0.02, 0.08, 0.3) * exp(-sx / 0.45)) * top * mix(1.0, 0.2, k); // 바닥 가장자리 빛 띠
        face += vec3(0.05, 0.14, 0.42) * g * (0.5 + 0.5 * shade);                           // 터치·발밑
      }
      gl_FragColor = vec4(min(max(mix(face, col, line) * kd * uGain * (1.0 - 0.9 * dk), vec3(0.0)), vec3(6.0)), 1.0);
    }`,
});
const unitBox = new THREE.BoxGeometry(1, 1, 1);

// ---------- 공간: 방(z 0~4, 폭 4.5m) + 이어진 복도(z 0 → -36) ----------
const XW = 2.25, ZN = 16, ZF = -36;
const dyn = []; // {kind, base: Vector3, size: Vector3, s (벽 방향)}
const FC = 0.25; // 바닥 칸
for (let i = 0; i < 18; i++) for (let z = ZN - FC / 2; z > ZF; z -= FC) dyn.push({kind: 'floor', x: -XW + FC / 2 + i * FC, z, h: 0});
for (const s of [-1, 1]) for (let z = ZN - 0.125; z > ZF; z -= 0.25) for (let y = -2.125; y < 3; y += 0.25)
  dyn.push({kind: 'wall', s, y, z, off: 0, pit: 0});
const floors = dyn.filter(b => b.kind === 'floor'), walls = dyn.filter(b => b.kind === 'wall');
const dynGeo = unitBox.clone(), glowA = new THREE.InstancedBufferAttribute(new Float32Array(dyn.length), 1);
const stGeo = unitBox.clone(); stGeo.setAttribute('aGlow', new THREE.InstancedBufferAttribute(new Float32Array(4096), 1));
dynGeo.setAttribute('aGlow', glowA);
const dynMesh = new THREE.InstancedMesh(dynGeo, gridMat, dyn.length); scene.add(dynMesh);
// 고정: 복도 천장 + 아치 갈비
const stat = [];
for (let z = 11.875; z > ZF; z -= 0.25) for (let x = -XW + 0.125; x < XW; x += 0.25) stat.push([[x, 3.125, z], [0.25, 0.25, 0.25], 0]);
for (let z = -1.5; z > ZF; z -= 3) {
  
  stat.push([[0, 2.85, z], [3.2, 0.3, 0.3], 0]);
}
{
  const m = new THREE.InstancedMesh(stGeo, gridMat, stat.length), o = new THREE.Object3D();
  stat.forEach(([p, sc, rz], i) => { o.position.set(...p); o.scale.set(...sc); o.rotation.set(0, 0, rz); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  scene.add(m);
}
// 빛 띠: 눈에서 멀수록 어둡게
const bars = [];
const bar = (geo, pos, base) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({color: 0x000000, toneMapped: false})); m.position.set(...pos); scene.add(m); bars.push({m, base}); };

for (let z = -0.75; z > ZF; z -= 1.5) bar(new THREE.BoxGeometry(3.4, 0.03, 0.07), [0, 2.97, z], [0.7, 3.2, 1.0]);

// 투사 안 되는 3m 위 (실제 전시장 벽)
{
  const m = new THREE.MeshBasicMaterial({color: 0x000000});
  const f = new THREE.Mesh(new THREE.PlaneGeometry(40, 20), m); f.position.set(0, 13, 0.02); scene.add(f);
  [-1, 1].forEach(s => { const p = new THREE.Mesh(new THREE.PlaneGeometry(10, 20), m); p.rotation.y = -s * Math.PI / 2; p.position.set(s * 2.26, 13, 2); scene.add(p); });
}

// ---------- 바닥 지형 (체험자 발 위치 f 기준) ----------
// 0.8m 안은 평평 → 계단식으로 최대 1.1m 꺼짐 → 3.6m 밖에서 다시 올라옴 + 바깥으로 동심원 고리 (멀수록 약해짐)
function terrain(x, z, f, amp) {
  const r = Math.hypot(x - f.x, z - f.y); // f = Vector2(x, z)
  const pit = -1.1 * ss(0.8, 1.7, r) * (1 - ss(2.6, 3.8, r));
  const rings = 0.26 * Math.cos(2 * Math.PI * (r - 2.0) / 0.75) * ss(1.3, 2.2, r) * Math.exp(-(r - 2.0) * 0.12);
  const h = amp * (pit + rings);
  return Math.round(h / 0.125) * 0.125; // 계단식
}
// ---------- 벽 물결 (터치들) ----------
const hsh = (a, b, c) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return h - Math.floor(h); };
// 반경 0.5m 안의 블록마다 방향(나옴/들어감)과 거리(0.125~0.5m)가 무작위. 0.25초에 움직이고 4.5초 뒤 제자리로
function wallOff(b, t, touches) {
  let off = 0;
  for (const tc of touches) {
    if (b.s !== tc.s) continue;
    const tt = t - tc.t; if (tt <= 0 || Math.abs(b.y - tc.y) > 0.13 || Math.abs(b.z - tc.z) > 0.13) continue; // 터치한 블록 하나만
    const out = hsh(tc.y * 8, tc.z * 8, tc.t) < 0.5;                     // 볼록(나옴) / 오목(들어감) 무작위
    off += (out ? 0.25 : -0.375) * ss(0, 0.9, tt) * (1 - ss(6, 7.6, tt)); // 0.9초에 걸쳐 천천히 나오거나 들어감
  }
  return off;
}
function wallGlow(b, t, touches) {
  let g = 0;
  for (const tc of touches) {
    if (b.s !== tc.s) continue;
    const tt = t - tc.t, d = Math.max(Math.abs(b.y - tc.y), Math.abs(b.z - tc.z)); if (tt <= 0 || d > 1.0) continue;
    // 터치 확인: 그 블록이 환하게 켜졌다가 1.5초에 걸쳐 원래 밝기로. 둘레로 네모난 빛 고리가 한 번 퍼짐
    g = Math.max(g, d < 0.13 ? 6 * Math.exp(-tt * 1.3) * ss(0, 0.1, tt) + 0.6 * (1 - ss(1.5, 6, tt)) : 2.2 * gauss(d - 1.3 * tt, 0.13) * (1 - d)); // 네온 스타일은 면 발광이 약해 값을 크게
  }
  return g;
}
function wallOffRipple(b, t, touches) {
  let off = 0;
  for (const tc of touches) {
    if (b.s !== tc.s) continue;
    const tt = t - tc.t; if (tt <= 0) continue;
    const d = Math.hypot(b.y - tc.y, b.z - tc.z), R = 1.9;
    const w = 0.33 * (1 + 0.12 * d), env = ss(0, 0.3, tt) * Math.exp(-d * 0.08) * (1 - ss(4.5, 6.5, tt));
    off += env * (0.65 * gauss(d - R * tt, w) + 0.45 * gauss(d - R * (tt - 0.8), w) + 0.3 * gauss(d - R * (tt - 1.6), w) - 0.45 * gauss(d, 0.7) * (1 - ss(1.5, 3, tt)));
  }
  return Math.round(off / 0.05) * 0.05;
}
function wallGlowRipple(b, t, touches) {
  let g = 0;
  for (const tc of touches) {
    if (b.s !== tc.s) continue;
    const tt = t - tc.t; if (tt <= 0) continue;
    const d = Math.hypot(b.y - tc.y, b.z - tc.z);
    const ring = gauss(d - 1.9 * tt, 0.3 + 0.08 * d) * Math.exp(-d * 0.12);  // 동심원 한 번
    const core = 0.6 * gauss(d, 0.4) * Math.exp(-tt * 2.5);                       // 터치 지점 섬광
    g = Math.max(g, (ring + core) * (1 - ss(3.5, 5, tt)));
  }
  return Math.min(1, g);
}

// ---------- 손 (영상 설명용) ----------
const hand = new THREE.Group(); scene.add(hand);
{
  const skin = new THREE.MeshStandardMaterial({color: 0xa8775a, roughness: 0.7});
  const add = (geo, pos, rot = [0, 0, 0]) => { const m = new THREE.Mesh(geo, skin); m.position.set(...pos); m.rotation.set(...rot); hand.add(m); };
  const rb = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 5, r);
  add(rb(0.09, 0.1, 0.03, 0.012), [0, 0, 0]);
  [[-0.032, 0.075, 0.07], [-0.011, 0.085, 0.085], [0.011, 0.08, 0.08], [0.032, 0.07, 0.06]].forEach(([x, y, h]) => add(rb(0.019, h, 0.019, 0.009), [x, y, 0]));
  add(rb(0.022, 0.06, 0.02, 0.01), [-0.055, -0.01, 0.005], [0, 0, 0.7]);
  const dir = new THREE.Vector3(0.35, -0.6, 0.7).normalize(), arm = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.042, 0.45, 16), skin);
  arm.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir); arm.position.copy(dir).multiplyScalar(0.24).add(new THREE.Vector3(0, -0.04, 0)); hand.add(arm);
  hand.scale.setScalar(1.3);
}
scene.add(new THREE.HemisphereLight(0x9cffb8, 0x002208, 0.9));
const handLight = new THREE.PointLight(0x55ff80, 1.5, 3, 2); scene.add(handLight);
// ---------- 떠다니는 도형 ----------
const objs = [];
if (MODE === 'objects') {
  const sun = new THREE.DirectionalLight(0xffffff, 1.8); sun.position.set(1, 4, 3); scene.add(sun);
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const texW = (rx, ry) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const tex = (rx, ry) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#4a4a4a'; g.lineWidth = 4; g.strokeRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  // 칸 단위 전환: 도형 로컬 좌표를 CELL 크기 칸으로 나누고, 시작점에서 칸까지 거리 < uFront 인 칸만 새 모습
  // uKeep: 1 = 전부, 2 = 새 모습(앞쪽 칸), 3 = 이전 모습(뒤쪽 칸)
  const CELL = 0.1;
  const cellPatch = (mat, u) => {
    mat.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = 'varying vec3 vLP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vLP = position;');
      sh.fragmentShader = 'uniform float uFront, uKeep; uniform vec3 uStart; uniform vec3 uFlash; varying vec3 vLP;\n' + sh.fragmentShader
        .replace('void main() {', `void main() {
  float cd = distance((floor(vLP / ${CELL}) + 0.5) * ${CELL}, uStart);
  if (uKeep > 1.5 && uKeep < 2.5 && cd >= uFront) discard;
  if (uKeep > 2.5 && cd < uFront) discard;`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
  if (uKeep > 1.5 && uKeep < 2.5) gl_FragColor.rgb += uFlash * smoothstep(${CELL * 2.5}, 0.0, uFront - cd);`);
    };
    mat.customProgramCacheKey = () => 'cellmorph';
  };
  // 떠다니는 물체 = 방에 있던 가구 (build_worlds.py가 interaction의 도형 목록 자리에 끼워 넣어요)
  // 부품을 하나의 도형으로 합침(꼭짓점 색). 칸 단위 모습 전환은 기존 도형과 같음
  const Bx = (w, h, d) => new THREE.BoxGeometry(w, h, d), Cy = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n), Sp = (r, sx = 1, sy = 1) => new THREE.SphereGeometry(r, 12, 8).scale(sx, sy, 1);
  const mk = parts => { const gs = parts.map(([geo, col, pos, rot = [0, 0, 0]]) => {
    const c = new THREE.Color(col), hs = {}; c.getHSL(hs); if (hs.s > 0.08) c.setHSL(hs.h, Math.min(1, hs.s * 1.4 + 0.25), Math.min(0.6, hs.l)); c.multiplyScalar(1.5); // 더 쨍하게
    const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3);
    geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo.rotateX(rot[0]).rotateY(rot[1]).rotateZ(rot[2]).translate(...pos); });
    return mergeGeometries(gs).center(); };
  const WOOD = 0xf0d2ae, CREAM = 0xf2d6b3, WHITE = 0xfbf7f2, DARK = 0x2b2b30, CORAL = 0xf08a80, PINK = 0xf6a9ae, BLUE = 0x6b74e8, GREEN = 0x5c9e44, YEL = 0xf2d24a, MINT = 0x9fd0a8, H = Math.PI / 2;
  const chair = mk([[Bx(0.45, 0.07, 0.45), CORAL, [0, 0.46, 0]], [Bx(0.06, 0.45, 0.42), CORAL, [-0.21, 0.76, 0]], [Cy(0.03, 0.03, 0.38), DARK, [0, 0.24, 0]], [Cy(0.26, 0.28, 0.04, 16), DARK, [0, 0.03, 0]]]);
  const cactus = mk([[Cy(0.2, 0.16, 0.34), CORAL, [0, 0.17, 0]], [Cy(0.11, 0.11, 0.8, 10), GREEN, [0, 0.74, 0]], [Sp(0.11), GREEN, [0, 1.14, 0]], [Cy(0.065, 0.065, 0.3, 8), GREEN, [-0.21, 0.9, 0]], [Sp(0.065), GREEN, [-0.21, 1.05, 0]], [Cy(0.06, 0.06, 0.16, 8), GREEN, [-0.12, 0.76, 0], [0, 0, H]]]);
  const guitar = mk([[Cy(0.19, 0.19, 0.1, 16), WOOD, [0, 0.2, 0], [H, 0, 0]], [Cy(0.145, 0.145, 0.1, 16), WOOD, [0, 0.43, 0], [H, 0, 0]], [Cy(0.05, 0.05, 0.104, 12), DARK, [0, 0.36, 0], [H, 0, 0]], [Bx(0.05, 0.46, 0.025), DARK, [0, 0.76, 0.04]], [Bx(0.07, 0.16, 0.025), WOOD, [0, 1.02, 0.04]]]);
  const bed = mk([[Bx(1.0, 0.25, 2.0), WOOD, [0, 0.125, 0]], [Bx(1.0, 0.85, 0.06), WOOD, [0, 0.425, -1.03]], [Bx(0.96, 0.2, 1.96), WHITE, [0, 0.35, 0]], [Bx(1.02, 0.14, 1.35), BLUE, [0, 0.5, 0.3]], [Bx(0.6, 0.13, 0.4), WHITE, [0, 0.52, -0.75]], [Bx(0.9, 0.07, 0.34), PINK, [0, 0.6, 0.75]]]);
  const lamp = mk([[Cy(0.06, 0.06, 0.02), WOOD, [0, 0.01, 0]], [Cy(0.012, 0.012, 0.3, 6), WOOD, [0, 0.16, 0]], [Cy(0.08, 0.14, 0.18), 0xfff0e0, [0, 0.38, 0]]]);
  const plush = mk([[Sp(0.16, 0.75, 1.15), PINK, [0, 0, 0]], [Sp(0.014), DARK, [0.115, 0.03, -0.04]], [Sp(0.014), DARK, [0.115, 0.03, 0.04]]]);
  const shelf = mk([[Bx(0.02, 1.8, 0.62), WOOD, [-0.14, 0.9, 0]], [Bx(0.3, 1.8, 0.02), WOOD, [0, 0.9, -0.3]], [Bx(0.3, 1.8, 0.02), WOOD, [0, 0.9, 0.3]],
    ...[0.02, 0.46, 0.9, 1.34, 1.79].map(y => [Bx(0.3, 0.02, 0.58), WOOD, [0, y, 0]]),
    ...[0.02, 0.46, 0.9, 1.34].flatMap((y, k) => [PINK, MINT, YEL, BLUE, CORAL].slice(0, 3 + k % 3).map((c, i) => [Bx(0.15, 0.2 + 0.03 * ((i + k) % 3), 0.04), c, [-0.02, y + 0.12 + 0.015 * ((i + k) % 3), -0.24 + i * 0.046]]))]);
  const desk = mk([[Bx(0.6, 0.03, 1.2), WOOD, [0, 0.715, 0]], ...[[-0.26, -0.56], [0.26, -0.56], [-0.26, 0.56], [0.26, 0.56]].map(([x, z]) => [Bx(0.04, 0.7, 0.04), WOOD, [x, 0.35, z]]),
    [Bx(0.5, 0.5, 0.4), CREAM, [0.02, 0.44, 0.34]], [Bx(0.025, 0.33, 0.55), DARK, [0.14, 1.01, -0.05]], [Bx(0.03, 0.12, 0.04), DARK, [0.17, 0.8, -0.05]], [Bx(0.2, 0.015, 0.22), DARK, [0.13, 0.738, -0.05]]]);
  // 도형(기존)도 같은 방식으로: 꼭짓점 색 하나
  const shp = (geo, col) => mk([[geo, col, [0, 0, 0]]]);
  // [도형, 격자 반복, 크기 배율] — 도형 10 + 가구 4를 섞어서 무작위 순서로
  const things = [[chair, [4, 4], 1.25], [cactus, [4, 4], 1.3], [guitar, [4, 4], 1.5], [lamp, [4, 4], 3.0],
    [shp(new THREE.SphereGeometry(0.6, 20, 12), 0xe8262c), [12, 6], 1.3], [shp(new THREE.ConeGeometry(0.35, 0.8, 12), 0xf5d21f), [8, 3], 1.7], [shp(new THREE.BoxGeometry(0.5, 0.5, 0.5), 0xff8a1c), [3, 3], 1.5],
    [shp(new THREE.TorusGeometry(0.42, 0.14, 10, 22), 0x2fd06a), [16, 4], 1.6], [shp(new THREE.OctahedronGeometry(0.45), 0xe03fd8), [3, 3], 1.6], [shp(new THREE.IcosahedronGeometry(0.4), 0x22d3c5), [3, 3], 1.5],
    [shp(new THREE.CylinderGeometry(0.3, 0.3, 0.8, 16), 0x2f7cff), [8, 3], 1.5], [shp(new THREE.TetrahedronGeometry(0.5), 0xff7ec8), [3, 3], 1.6], [shp(new THREE.DodecahedronGeometry(0.42), 0xf2f2f2), [3, 3], 1.5],
    [shp(new THREE.TorusGeometry(0.3, 0.3, 12, 20), 0x8a5cff), [12, 6], 1.4]];
  // 네온 와이어 색 (초록 공간과 구분되게: 분홍, 하늘, 노랑, 주황, 보라, 흰색, 빨강, 파랑)
  const WIRE = [[1.9, 0.3, 1.2], [0.3, 1.6, 1.9], [1.9, 1.5, 0.2], [1.9, 0.7, 0.15], [1.0, 0.4, 1.9], [1.6, 1.6, 1.6], [1.9, 0.25, 0.3], [0.3, 0.6, 1.9]];
  for (let i = things.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [things[i], things[j]] = [things[j], things[i]]; }
  // 경로 f(t) → [x, y, z], 회전 속도
  const paths = [
    [t => [3.7 * Math.sin(t * 0.42), 1.9, -3.5], 0.2],                                       // 좌우 벽 관통
    [t => [-0.9, 1.4 + 2.3 * Math.sin(t * 0.6 + 1), -6.5], 0.6],                            // 바닥·천장 관통
    [t => [3.3 * Math.sin(t * 0.5 + 2), 1.0, -8 + 2 * Math.cos(t * 0.5 + 2)], 0.9],
    [t => [3.5 * Math.sin(t * 0.36 + 4), 2.2, -11], 0.7],
    [t => [1.2, 1.5 + 2.2 * Math.sin(t * 0.5), -14 + 3 * Math.sin(t * 0.3)], 0.8],
    [t => [-2.25 - 0.1 + 0.9 * (0.5 + 0.5 * Math.sin(t * 0.7)), 1.6, 0.6], 1.1],              // 가까운 왼쪽 벽에서 나왔다 들어감
    [t => [3.6 * Math.sin(t * 0.3 + 1), 1.0, -18], 0.3],
    [t => [0.9 * Math.sin(t * 0.4 + 0.5), 1.45 + 0.25 * Math.sin(t * 0.5), -2.4 + 3.0 * (0.5 + 0.5 * Math.sin(t * 0.33 - 1.2))], 0.6], // 복도에서 방 안으로
    [t => [3.4 * Math.sin(t * 0.38 + 3), 0.9, -1.6], 0.5],
    [t => [1.3, 1.3 + 2.4 * Math.sin(t * 0.52 + 2.5), -4.8], 0.7],
    [t => [3.6 * Math.sin(t * 0.33 + 5.2), 2.3, -6.2], 0.4],
    [t => [-1.4, 1.5 + 2.3 * Math.sin(t * 0.44 + 4), -9.5], 0.6],
    [t => [2.25 + 0.1 - 0.9 * (0.5 + 0.5 * Math.sin(t * 0.6 + 2)), 1.2, 3.3], 0.9],           // 가까운 오른쪽 벽에서 나왔다 들어감
    [t => [3.5 * Math.sin(t * 0.4 + 0.7), 1.6, -13], 0.5],
  ];
  const defs = things.map(([geo, rep, size], i) => [geo, 0, rep, t => { const p = paths[i][0](t); if (p[2] < 0) p[2] *= 0.6; return p; }, paths[i][1], size * ([5, 7, 8, 12].includes(i) ? 0.5 : 1)]); // 복도 경로를 방 쪽으로 당김
  defs.forEach(([geo, color, rep, path, spin], i) => {
    const g = new THREE.Group(); scene.add(g);
    geo.computeBoundingSphere(); const R = geo.boundingSphere.radius;
    const start = new THREE.Vector3(-0.7, 0.6, 0.4).normalize().multiplyScalar(R);
    const U = () => ({uFront: {value: 0}, uKeep: {value: 1}, uStart: {value: start}, uFlash: {value: new THREE.Vector3(0.6, 1.4, 0.8)}});
    const mk = (mat, u) => { cellPatch(mat, u); return mat; };
    const u0 = U(), u1 = U(), u2 = U();
    const solid = new THREE.Mesh(geo, mk(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.45}), u0));
    const grey = new THREE.Mesh(geo, mk(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.9, emissiveMap: texW(...rep)}), u1));
    grey.add(new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), mk(new THREE.LineBasicMaterial({color: 0xffffff}), u1)));
    const neon = new THREE.Group();
    neon.add(new THREE.Mesh(geo, mk(new THREE.MeshBasicMaterial({color: 0x020c05}), u2)));
    const wl = new THREE.LineSegments(new THREE.WireframeGeometry(geo), mk(new THREE.LineBasicMaterial({color: 0x000000, toneMapped: false}), u2));
    neon.add(wl);
    g.add(solid, grey, neon);
    objs.push({g, looks: [solid, grey, neon], us: [u0, u1, u2], maxD: 2 * R + CELL, wl, path, spin, ph: i * 0.37, size: defs[i][5], wc: WIRE[i % WIRE.length]});
  });
}
function updateObjs(tr) {
  const t = tr * 0.5; // 움직임만 느리게 (모습 전환 속도는 그대로)
  for (const o of objs) {
    // 부유: 기본 경로에 서로 다른 느린 흔들림을 겹쳐 곡선으로 둥실둥실
    const i = o.ph / 0.37, [px, py, pz] = o.path(t);
    o.g.position.set(
      px + 0.45 * Math.sin(t * 0.53 + i * 1.7) + 0.18 * Math.sin(t * 1.13 + i * 2.9),
      py + 0.32 * Math.sin(t * 0.71 + i * 2.3) + 0.12 * Math.sin(t * 1.41 + i * 0.6),
      pz + 0.7 * Math.sin(t * 0.37 + i * 0.9) + 0.22 * Math.sin(t * 0.97 + i * 1.3));
    o.g.rotation.set(t * o.spin * 0.35 + 0.5 * Math.sin(t * 0.6 + i), t * o.spin * 0.5 + 0.4 * Math.sin(t * 0.45 + i * 2), 0.45 * Math.sin(t * 0.8 + i * 3));
    const idx = o.idx, nx = (idx + 1) % 3;
    const p = o.tp;   // 전환 진행 (약 1초)
    const front = Math.floor(p * 14) / 14 * o.maxD;                         // 14단계로 착착착
    o.looks.forEach((m, i) => { m.visible = i === idx || (p > 0 && i === nx); });
    o.us.forEach((u, i) => { u.uKeep.value = p > 0 ? (i === nx ? 2 : i === idx ? 3 : 1) : 1; u.uFront.value = front; });
    { const cy = tr / 15 + o.ph * 0.61, u = cy - Math.floor(cy); /* 15초 주기로 벽에서 나왔다가(4.5초) 떠다니고 다시 벽으로 들어감(4.5초). 물체마다 시차 */ const a = Math.min(ss(0, 1, objK * 1.55 - (o.ph % 2.59) * 0.2), ss(0, 1, Math.min(u, 1 - u) / 0.3)), sd = (Math.round(o.ph / 0.37) + Math.floor(cy)) % 2 ? 1 : -1; /* 벽 밖에서 들어오고 벽 밖으로 나감 (크기는 그대로) */ o.g.scale.setScalar(o.size * (1 - 0.65 * ss(0.3, 2.8, o.g.position.z + world.position.z)) * (0.3 + 0.7 * ss(1.0, 3.4, Math.hypot(o.g.position.x - uEye.value.x, o.g.position.y - uEye.value.y, o.g.position.z + world.position.z - uEye.value.z)))); /* 방 안쪽(입구 쪽)으로 올수록 작게: 3인칭 화면을 덮지 않도록 */ o.g.visible = a > 0.001; o.g.position.x += (sd * (3.5 + (o.rad || 1)) - o.g.position.x) * (1 - a); }
    const k = 1 - 0.85 * ss(2, 22, o.g.position.distanceTo(cam.position)); // 네온도 멀수록 어둡게
    { const kk = (0.4 + 0.6 * k) * 2.3; o.wl.material.color.setRGB(o.wc[0] * kk, o.wc[1] * kk, o.wc[2] * kk); }
  }
}
scene.remove(hand); handLight.intensity = 0;
// world: 공간 전체를 위(가라앉는 착시)나 앞뒤(걷는 착시)로 움직이기 위한 묶음
const world = new THREE.Group(), lf = new THREE.Vector2(), pf = new THREE.Vector2(0, 99); let wob = 0;
for (const c of scene.children.slice()) if (!c.isLight) world.add(c);
scene.add(world);
const M4 = dynMesh.instanceMatrix.array;
const setM = (i, x, y, z, sx, sy, sz) => { const o = i * 16; M4.fill(0, o, o + 16); M4[o] = sx; M4[o + 5] = sy; M4[o + 10] = sz; M4[o + 12] = x; M4[o + 13] = y; M4[o + 14] = z; M4[o + 15] = 1; };
// 무너짐: 0.25m 덩어리마다 다른 지연 뒤에 중력으로 떨어짐
for (const b of floors) { b.cx = b.x; b.cz = b.z; const h = Math.sin(Math.floor(b.x / 0.5) * 127.1 + Math.floor(b.z / 0.5) * 311.7) * 43758.5453; b.dl = 0.02 + 0.3 * (h - Math.floor(h)); b.v = 0; b.wait = b.dl; }
const objInit = () => objs.forEach((o, i) => { o.idx = i % 3; o.tp = 0; o.cool = 0; o.code = undefined; o.near = new Set(); o.rad = (o.maxD - 0.1) / 2 * o.size * 0.8; });
objInit();
function reset() { objInit(); for (const b of floors) { b.h = 0; b.v = 0; b.wait = b.dl; b.fall = false; } for (const b of walls) { b.off = 0; b.glow = 0; b.pit = 0; } }
// feet: Vector2(x, z), amp: 바닥 지형 세기 0~1, touches: [{t, s, y, z}]
function step(dt, feet, amp, t, touches, zoff = 0, inv = 0) { // inv: 0 = 발밑이 볼록(주변이 꺼짐), 1 = 발밑이 오목
  feet = lf.set(feet.x, feet.y - zoff); // 공간이 흐른 만큼 보정한 발 위치
  // 걷는 동안에만 구덩이가 울렁임 (서 있으면 잦아듦). 발에서 바깥으로 퍼지는 물결
  const sp = dt > 0 ? Math.hypot(feet.x - pf.x, feet.y - pf.y) / dt : 0; pf.copy(feet); wob += (Math.min(1, sp / 0.5) - wob) * Math.min(1, dt * (sp > 0.05 ? 4 : 1.6));
  for (const b of floors) {
    const r = Math.hypot(b.x - feet.x, b.z - feet.y), bowl = 0; // 착지 뒤엔 구덩이를 메우고, 공간 전체가 올라와(sink) 내가 오목한 자리에 서 있게 됨
    const t0 = Math.round(terrain(b.cx, b.cz, feet, amp) / 0.25) * 0.25, tg = inv > 0 ? Math.round((t0 + (bowl - t0) * inv) / 0.25) * 0.25 : t0;
    b.w = 0.16 * wob * amp * (1 - inv) * Math.sin(2 * Math.PI * (r / 1.5 - t * 0.75)) * ss(0.5, 1.3, r) * Math.exp(-r / 3.5); // 물결: 발에서 퍼지는 부드러운 동심원 파도 (계단 없이)
    b.glow = 0.5 * amp * (1 - ss(0.3, 1.0, r)) * (1 - inv) - 0.7 * inv * (1 - ss(0.4, 0.9, r)) + 0.3 * inv * amp * Math.exp(-(((r - 1.8) / 0.4) ** 2)); // 볼록할 땐 켜짐. 오목할 땐 깊을수록 어둡고, 가장자리 바닥은 밝은 테
    if (tg < b.h - 0.01) { // 내려갈 때: 잠깐 버티다가 가속하며 무너짐
      if (b.wait > 0) b.wait -= dt;
      else { b.fall = true; b.v -= 7 * dt; b.h += b.v * dt; if (b.h <= tg) { b.h = tg; b.v = 0; b.fall = false; } }
    } else { b.v = 0; b.wait = b.dl; b.fall = false; b.h += (tg - b.h) * Math.min(1, dt * (1.5 + 12 * b.dl)); } // 다시 맞춰질 때는 덩어리마다 다른 속도로
  }
  for (const b of walls) {
    b.off = wallOff(b, t, touches); b.glow = wallGlow(b, t, touches);
    // 발밑 구덩이가 옆벽으로도 이어짐: 사람 가까운 벽이 계단식으로 물러남 (위로 갈수록 약하게)
    const r = Math.hypot(b.s * 2.25 - feet.x, b.z - feet.y);
    const tg = (1 - inv) * amp * 0.35 * ss(0.8, 1.7, r) * (1 - ss(2.6, 3.8, r)) * (1 - ss(0.1, 1.2, b.y));
    b.pit += (tg - b.pit) * Math.min(1, dt * 3.5);
  }
  // 물체 모습 전환: 벽(x=±2.25)·바닥(y=0)·천장(y=3)을 지나거나 다른 물체와 닿는 순간에만 시작 (1초 동안 칸 단위로)
  updateObjs(t);
  for (const o of objs) {
    const p = o.g.position, code = (Math.abs(p.x) > 2.25 ? 1 : 0) + (p.y < 0 ? 2 : 0) + (p.y > 3 ? 4 : 0);
    let hit = o.code !== undefined && code !== o.code; o.code = code;
    for (const q of objs) if (q !== o) { if (p.distanceTo(q.g.position) < o.rad + q.rad) { if (!o.near.has(q)) hit = true; o.near.add(q); } else o.near.delete(q); }
    if (o.tp > 0) { o.tp += dt; if (o.tp >= 1) { o.idx = (o.idx + 1) % 3; o.tp = 0; } }
    else if (hit && o.cool <= 0 && objK > 0.5) { o.tp = 0.001; o.cool = 2.5; }
    o.cool -= dt;
  }
}
// sink: 공간 전체가 그만큼 올라오고 발밑만 제자리에 남음 = 내가 아래로 내려가는 착시. zoff: 공간이 앞뒤로 흐름
function draw(eye, t, k, feet, sink = 0, zoff = 0) {
  objK = k; uEye.value.copy(eye); cam.position.copy(eye); uFeet.value.copy(feet);
  world.position.set(0, sink, zoff); uSink.value = sink; uZ.value = zoff; const fx = feet.x, fz = feet.y - zoff; proxy.position.set(fx, 0, fz);
  dyn.forEach((b, i) => {
    if (b.kind === 'floor') { const rr = Math.hypot(b.x - fx, b.z - fz); // 오목한 자리: 볼록한 구덩이처럼 0.125m 단 + 동심원 고리 + 칸마다 조금씩 다른 높이
      const sk = sink > 0.001 ? Math.round(sink * ((1 - ss(0.6, 1.9, rr)) - 0.28 * Math.cos(2 * Math.PI * (rr - 1.9) / 0.75) * ss(1.1, 1.9, rr) * Math.exp(-Math.max(0, rr - 1.9) * 0.5) * (1 - ss(3, 4.2, rr)) + 0.3 * (b.dl - 0.17) * ss(0.7, 1.3, rr)) / 0.125) * 0.125 : 0;
      const top = (b.fall ? b.h : Math.round(b.h / 0.125) * 0.125) + (b.w || 0) - Math.min(sk, sink), bot = -3.6; setM(i, b.x, (top + bot) / 2, b.z, FC, top - bot, FC); }
    else setM(i, b.s * 2.75 - b.s * (b.off - Math.round(b.pit / 0.125) * 0.125), b.y, b.z, 1, 0.25, 0.25);
    glowA.array[i] = b.glow || 0;
  });
  glowA.needsUpdate = true; dynMesh.instanceMatrix.needsUpdate = true;
  for (const b of bars) { const k2 = uGain.value * (1 - 0.88 * ss(2, 22, b.m.position.distanceTo(eye))); b.m.material.color.setRGB(b.base[0] * k2, b.base[1] * k2, b.base[2] * k2);
    if (uIce.value === 1 || uIce.value === 2) b.m.material.color.setRGB(1.2 * k2, 1.5 * k2, 2.1 * k2);
    if (uRain.value) { const d = b.m.position.distanceTo(eye); b.m.material.color.setHSL(((0.45 - d * 0.05) % 1 + 1) % 1, 0.9, 0.55).multiplyScalar(2.4 * uGain.value * (1 - 0.6 * ss(2, 22, d))); } }
  updateObjs(t);
}
// 그리기. ?grid=neon 이면 먼저 공간을 바닥 높이에서 위아래로 뒤집어 그려 바닥 반사에 씀
const reflRT = new THREE.WebGLRenderTarget(1280, 1024, {type: THREE.HalfFloatType}), blackT = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blackT.needsUpdate = true;
tRefl.value = blackT;
// 바닥에 비칠 관람객 대역: 반사용 렌더에서만 보임 (실제 설치에서는 깊이 카메라의 실루엣)
const proxy = new THREE.Group(); proxy.visible = false; world.add(proxy);
{ const pm = c => new THREE.MeshBasicMaterial({color: new THREE.Color(...c)}), pa = (g, m, y) => { const o = new THREE.Mesh(g, m); o.position.y = y; proxy.add(o); };
  pa(new THREE.CapsuleGeometry(0.13, 0.6, 4, 12), pm([0.12, 0.14, 0.18]), 0.45); pa(new THREE.CapsuleGeometry(0.17, 0.42, 4, 12), pm([0.5, 0.56, 0.52]), 1.15); pa(new THREE.SphereGeometry(0.11, 12, 8), pm([0.42, 0.33, 0.28]), 1.58); }
// 화살표 버튼: 벽에서 튀어나온 블록. 깜빡이며 나타나고, 누르고 있으면 공간이 흐름. 공간(world)과 따로라 벽에 그대로 붙어 있음
const btnG = [1, -1].map(sd => {
  const g = new THREE.Group(); g.position.set(sd * 2.45, sd > 0 ? 1.35 : 1.5, sd > 0 ? 1.7 : 2.3); g.visible = false; scene.add(g);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineJoin = x.lineCap = 'round'; x.strokeRect(22, 22, 212, 212);
  for (const o of [-28, 28]) { x.beginPath(); x.moveTo(150 + o, 70); x.lineTo(92 + o, 128); x.lineTo(150 + o, 186); x.stroke(); } // « : 양쪽 벽 모두 복도 쪽(왼쪽 벽은 입구 쪽)을 가리킴
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({color: 0x010a05})));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({map: t, transparent: true, toneMapped: false}));
  face.position.x = -sd * 0.252; face.rotation.y = -sd * Math.PI / 2; g.add(face);
  return {g, face, sd};
});
// list: [{k: 나타난 정도 0~1, held: 누르는 중}] — [오른쪽 벽(앞으로), 왼쪽 벽(뒤로)]
function setBtns(list, t) { btnG.forEach((b, i) => { const s = list[i]; b.g.visible = !!s && s.k > 0.01; if (!b.g.visible) return;
  const bl = s.held ? 1.7 : 0.6 + 0.4 * Math.sin(t * 7); b.face.material.color.setRGB(0.3 * bl, 2.2 * bl, 0.9 * bl);
  b.g.scale.setScalar(s.k); b.g.position.x = b.sd * (2.45 + (s.held ? 0.025 : 0)); }); } // 눌려도 벽 면(2.25)보다는 앞에 있어야 보임
function renderTo(renderer, cam, rt) {
  if (uIce.value === 3) {
    const bv = btnG.map(b => b.g.visible); btnG.forEach(b => b.g.visible = false);
    world.scale.y = -1; uRefl.value = 1; tRefl.value = blackT; proxy.visible = true;
    renderer.setRenderTarget(reflRT); renderer.render(scene, cam);
    world.scale.y = 1; uRefl.value = 0; proxy.visible = false; btnG.forEach((b, i) => b.g.visible = bv[i]); tRefl.value = reflRT.texture; uRes.value.set(rt.width, rt.height);
  }
  renderer.setRenderTarget(rt); renderer.render(scene, cam);
}
return {scene, reset, step, draw, uGain, renderTo, setBtns, objs};
}
