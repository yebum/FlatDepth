// 실제 전시 공간: 알코브(벽 3면 + 바닥)에 가상 장면을 off-axis(Kooima)로 투사하고, 프로젝터·센서·관람객을 함께 보여 줘요.
// 좌표(m): 정면 벽 z=0, 왼쪽 벽 x=-1.95, 오른쪽 칸막이 x=+1.95, 바닥 y=0, 입구 z=4. 투사 높이 2.75m, 천장고 10m. (정면 3.9 m · 좌우 4.0 m · 높이 2.75 m)
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {Reflector} from 'three/addons/objects/Reflector.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const PI = Math.PI;

export const AW = 1.95, AH = 2.75; // 맵핑 구역 반폭·투사 높이
export async function makeVenue(renderer, personUrl) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x020203);
  scene.fog = new THREE.FogExp2(0x020203, 0.02);
  scene.add(new THREE.HemisphereLight(0xaab4c8, 0x1a1a1c, 0.3));
  const rim = new THREE.DirectionalLight(0xc8d4ee, 0.3); rim.position.set(-3, 7, 12); scene.add(rim);
  const key = new THREE.DirectionalLight(0xbfc8dc, 0.14); key.position.set(4, 9, 8); scene.add(key);

  // ---------- 전시장 ----------
  const wallM = new THREE.MeshStandardMaterial({color: 0xd6d5d1, roughness: 0.95});
  const floorM = new THREE.MeshStandardMaterial({color: 0x3a3b40, roughness: 0.55});
  const darkM = new THREE.MeshStandardMaterial({color: 0x17181b, roughness: 0.8});
  const add = (geo, mat, pos, rot = [0, 0, 0], parent = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); parent.add(m); return m; };
  // 공고문 공간구성안(13.3m × 15.96m) 기준. 내 좌표: z = 동쪽(입구 쪽), x = 북쪽. 서쪽 벽 z=0, 남쪽 벽 x=-AW, 북쪽 칸막이 x=AW (맵핑 구역 정면 3.9 m에 맞춤)
  // '시각의 착각' 구역 = 동서 13.3m × 남북 4.49m, 천장고 10m. 그 북쪽 메인 전시실은 천장고 4.2m. 맵핑 구역은 이 구역의 서쪽 끝
  const HL = 13.3, NX = 13.71, PX = AW + 0.01, LOW = 4.2; // 칸막이 면은 투사면(x=AW) 바로 뒤에 둠: 앞에 두면 투사 그림을 가림
  add(new THREE.PlaneGeometry(NX + AW, HL), floorM, [(NX - AW) / 2, 0, HL / 2], [-PI / 2, 0, 0]);
  // 바닥 거울 반사는 뺌: 정면 벽의 밝은 창문이 바닥에 또렷이 비쳐 어색했음
  const box = (x0, x1, y0, y1, z0, z1, mat = wallM) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat, [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]);
  box(-AW, PX, 0, 10, -0.2, 0); box(PX, NX, 0, LOW, -0.2, 0);                       // 서쪽 벽 (구역 10m / 전시실 4.2m)
  box(-AW - 0.2, -AW, 0, 10, -0.2, HL + 0.2);                                            // 남쪽 벽
  box(PX, PX + 0.15, 0, 10, 0, 5.39); box(PX, PX + 0.15, 0, 10, 7.74, HL);             // 북쪽 칸막이 (5.39~7.74m는 전시실로 통하는 개구부)
  box(PX, PX + 0.15, 2.7, 10, 5.39, 7.74);                                             // 개구부 위 벽
  box(-AW, 0.15, 0, 10, HL, HL + 0.2); box(1.15, PX, 0, 10, HL, HL + 0.2); box(0.15, 1.15, 2.4, 10, HL, HL + 0.2); // 동쪽 벽 + 입구
  box(-AW - 0.2, PX + 0.15, 10, 10.2, -0.2, HL + 0.2, darkM);                              // 10m 천장
  box(PX + 0.15, NX, LOW, LOW + 0.2, 0, HL, darkM); box(PX, NX, 0, LOW, HL, HL + 0.2); // 전시실 천장·동쪽 벽
  // 입구로 새어 드는 로비 빛
  add(new THREE.PlaneGeometry(1.0, 2.4), new THREE.MeshBasicMaterial({color: 0x6f6a5e}), [0.65, 1.2, HL + 0.19], [0, PI, 0]);
  { const l = new THREE.PointLight(0xffe2b8, 2.2, 7, 2); l.position.set(0.65, 2.0, HL - 0.5); scene.add(l); }
  // 같은 구역의 다른 전시물 (도면 위치, 높이는 추정): 옵티컬 아트·키네틱 일루전(남쪽 벽), 조트로프·스트로보스코프 2대
  // 옵티컬 아트 패널: 동심원 / 줄무늬 / 체커 (흑백 무늬에 색 조명)
  const opTex = k => { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#111'; g.fillRect(0, 0, 256, 256); g.fillStyle = g.strokeStyle = '#fff';
    if (k % 3 === 0) { g.lineWidth = 9; for (let r = 10; r < 190; r += 20) { g.beginPath(); g.arc(128, 128, r, 0, 7); g.stroke(); } }
    else if (k % 3 === 1) { for (let i = -16; i < 32; i += 2) { g.beginPath(); g.moveTo(i * 16, 0); g.lineTo(i * 16 + 16, 0); g.lineTo(i * 16 + 16 - 128, 256); g.lineTo(i * 16 - 128, 256); g.fill(); } }
    else for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2) g.fillRect(i * 32, j * 32, 32, 32);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
  const glowP = (w, h, pos, rot, c, k = 0) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: c, map: opTex(k)}), pos, rot); m.material.color.multiplyScalar(0.1); return m; }; // 다른 작품은 어둠 속 윤곽 정도로만
  box(-AW + 0.13, -AW + 0.74, 0, 1.0, 4.71, 12.9, darkM);
  for (let i = 0; i < 6; i++) { const z = 5.4 + i * 1.35, c = [0xe8d27a, 0x7ac8e8, 0xe88a7a, 0xa0e87a, 0xc79af0, 0xe8d27a][i];
    glowP(0.95, 0.95, [-AW + 0.01, 1.85, z], [0, PI / 2, 0], c, i); }
  for (const z0 of [8.25, 10.03]) { box(0.68, 1.49, 0, 1.2, z0, z0 + 1.2, darkM); add(new THREE.CylinderGeometry(0.3, 0.3, 0.26, 28, 1, true), new THREE.MeshBasicMaterial({color: 0x17140a, map: opTex(1), side: THREE.DoubleSide}), [1.085, 1.38, z0 + 0.6]); add(new THREE.CylinderGeometry(0.33, 0.33, 0.03, 28), darkM, [1.085, 1.235, z0 + 0.6]);
    }
  // 개구부 너머 메인 전시실: 신체 착각 체험, 맥거크·무게·촉각 착각 (윤곽과 색 조명만)
  for (const [x0, x1, z0, z1, h, c] of [[PX, 3.51, 1.38, 3.6, 1.0, 0x5a78c8], [4.21, 6.23, 5.39, 7.41, 1.0, 0xc86a4a], [PX, 7.28, 0.07, 1.38, 1.0, 0x5a78c8]]) {
    box(x0, x1, 0, h, z0, z1, darkM); const l = new THREE.PointLight(c, 0.25, 6, 2); l.position.set((x0 + x1) / 2, 2.2, (z0 + z1) / 2); scene.add(l); }

  // ---------- 장비: 트러스 + 프로젝터 4대 + 깊이 카메라 + 라이다 ----------
  const hw = new THREE.Group(); scene.add(hw);
  const metalM = new THREE.MeshStandardMaterial({color: 0x8a8d93, roughness: 0.45, metalness: 0.7});
  const TY = 4.9;
  function truss(a, b) { // 위아래 현재 + 사재
    const d = b.clone().sub(a), len = d.length(), g = new THREE.Group(); g.position.copy(a).add(b).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(V(1, 0, 0), d.clone().normalize()); hw.add(g);
    for (const y of [0.1, -0.1]) for (const z of [0.1, -0.1]) add(new THREE.BoxGeometry(len, 0.03, 0.03), metalM, [0, y, z], [0, 0, 0], g);
    const n = Math.round(len / 0.4);
    for (let i = 0; i <= n; i++) { const x = -len / 2 + i * len / n; add(new THREE.BoxGeometry(0.02, 0.2, 0.2), metalM, [x, 0, 0], [0, 0, 0], g); }
  }
  const TX = AW - 0.2, TZ0 = 0.4, TZ1 = 4.7; // 구역 폭 4.49m 안에 들어가게
  truss(V(-TX, TY, TZ0), V(TX, TY, TZ0)); truss(V(-TX, TY, TZ1), V(TX, TY, TZ1));
  truss(V(-TX, TY, TZ0), V(-TX, TY, TZ1)); truss(V(TX, TY, TZ0), V(TX, TY, TZ1)); truss(V(-TX, TY, 2.2), V(TX, TY, 2.2));
  for (const x of [-TX, TX]) for (const z of [TZ0, TZ1]) add(new THREE.BoxGeometry(0.012, 10 - TY, 0.012), metalM, [x, (10 + TY) / 2, z], [0, 0, 0], hw);

  // ---------- 투사면 4개 (pa 왼쪽 아래, pb 오른쪽 아래, pc 왼쪽 위: 공간 안에서 볼 때) ----------
  const SURF = [
    {name: 'front', pa: V(-AW, 0, 0), pb: V(AW, 0, 0), pc: V(-AW, AH, 0), res: [1996, 1408], proj: V(0, TY - 0.22, 4.55)},
    {name: 'left', pa: V(-AW, 0, 4), pb: V(-AW, 0, 0), pc: V(-AW, AH, 4), res: [2048, 1408], proj: V(1.3, TY - 0.22, 2.2)},
    {name: 'right', pa: V(AW, 0, 0), pb: V(AW, 0, 4), pc: V(AW, AH, 0), res: [2048, 1408], proj: V(-1.3, TY - 0.22, 2.2)},
    {name: 'floor', pa: V(-AW, 0, 4), pb: V(AW, 0, 4), pc: V(-AW, 0, 0), res: [1996, 2048], proj: V(0, TY - 0.22, 2.2)},
  ];
  const uFeet = {value: V(0, 0, 9)}, uMix = {value: 0}, gA = {value: 1}, gB = {value: 1};
  const aniso = renderer.capabilities.getMaxAnisotropy();
  const beamM = [], lensM = new THREE.MeshBasicMaterial({color: 0x7a8496}) /* 흰색이면 카메라가 렌즈 앞을 지날 때 크게 번짐 */;
  for (const s of SURF) {
    s.vr = s.pb.clone().sub(s.pa).normalize(); s.vu = s.pc.clone().sub(s.pa).normalize(); s.vn = s.vr.clone().cross(s.vu);
    s.pd = s.pb.clone().add(s.pc).sub(s.pa); s.center = s.pb.clone().add(s.pc).multiplyScalar(0.5);
    s.cam = new THREE.PerspectiveCamera();
    s.cam.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(s.vr, s.vu, s.vn));
    s.rt = [0, 1].map(() => {
      const rt = new THREE.WebGLRenderTarget(s.res[0], s.res[1], {samples: 4, type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter});
      rt.texture.anisotropy = aniso; return rt;
    });
    s.pcam = new THREE.PerspectiveCamera(60, 1, 0.2, 14); s.pcam.position.copy(s.proj); if (s.name === 'floor') s.pcam.up.set(0, 0, -1); s.pcam.lookAt(s.center);
    { const fw = s.center.clone().sub(s.proj).normalize(); let mx = 0; for (const c of [s.pa, s.pb, s.pc, s.pd]) mx = Math.max(mx, fw.angleTo(c.clone().sub(s.proj)));
      s.pcam.fov = THREE.MathUtils.radToDeg(2 * mx) * 1.05; s.pcam.updateProjectionMatrix(); s.pcam.updateMatrixWorld(); s.pcam.layers.set(1); }
    s.srt = new THREE.WebGLRenderTarget(512, 512);
    const uni = {tA: {value: s.rt[0].texture}, tB: {value: s.rt[1].texture}, uMix, gA, gB, tSh: {value: s.srt.texture}, uShM: {value: new THREE.Matrix4().multiplyMatrices(s.pcam.projectionMatrix, s.pcam.matrixWorldInverse)}};
    // 투사된 빛: 흰 면 위의 그림 + 전시장 잔광. 바닥은 관람객 발밑에 그림자
    s.mat = new THREE.ShaderMaterial({uniforms: uni,
      vertexShader: `varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
      fragmentShader: `uniform sampler2D tA, tB, tSh; uniform mat4 uShM; uniform float uMix, gA, gB; varying vec2 vUv; varying vec3 vW;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        void main() {
          vec3 c = mix(texture2D(tA, vUv).rgb * gA, texture2D(tB, vUv).rgb * gB, uMix);
          c = min(max(c, vec3(0.0)), vec3(6.0)); // 튀는 값(무한대·NaN) 한 점이 블룸으로 크게 번지는 것 방지
          vec2 d = vUv - 0.5; // 가장자리를 어둡게 지우지 않음: 벽과 벽, 벽과 바닥이 만나는 모서리에 검은 틈이 생기기 때문
          c *= 1.0 - 0.36 * dot(d, d);
          c *= 0.965 + 0.07 * hash(floor(vUv * vec2(1100.0, 760.0)));
          vec4 q = uShM * vec4(vW, 1.0); vec2 su = q.xy / q.w * 0.5 + 0.5; float sh = 0.0;
          for (int i = 0; i < 9; i++) sh += texture2D(tSh, su + vec2(float(i % 3) - 1.0, float(i / 3) - 1.0) * 0.004).r;
          c *= 1.0 - 0.9 * step(0.0, q.w) * sh / 9.0;
          gl_FragColor = vec4(c + vec3(0.010, 0.011, 0.013), 1.0);
        }`});
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([s.pa, s.pb, s.pc, s.pd].flatMap(p => p.clone().addScaledVector(s.vn, 0.004).toArray()), 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 1, 1], 2)); g.setIndex([0, 1, 2, 2, 1, 3]);
    scene.add(new THREE.Mesh(g, s.mat));
    // 반사광: 투사면 평균색으로 주변(관람객·벽 위쪽·바닥)을 비춤
    s.light = new THREE.PointLight(0x000000, 1, 0, 2); s.light.position.copy(s.center).addScaledVector(s.vn, -1.9); // 면 뒤쪽에 둠: 가까이 선 관람객이 하얗게 타지 않게 scene.add(s.light);
    s.avg = new THREE.Color();
    // 프로젝터 본체 + 빛 원뿔
    const body = new THREE.Group(); body.position.copy(s.proj); body.lookAt(s.center); hw.add(body);
    add(new THREE.BoxGeometry(0.4, 0.16, 0.36), darkM, [0, 0, 0], [0, 0, 0], body);
    add(new THREE.CylinderGeometry(0.05, 0.06, 0.08, 20), darkM, [0, 0, 0.2], [PI / 2, 0, 0], body);
    add(new THREE.CircleGeometry(0.042, 20), lensM, [0, 0, 0.245], [0, 0, 0], body);
    add(new THREE.BoxGeometry(0.03, 0.22, 0.03), metalM, [s.proj.x, TY - 0.11, s.proj.z], [0, 0, 0], hw);
    body.updateMatrixWorld(true);
    const lens = body.localToWorld(V(0, 0, 0.25)), cs = [s.pa, s.pb, s.pd, s.pc], tri = [];
    const vc = [];
    for (let i = 0; i < 4; i++) { tri.push(lens, cs[i], cs[(i + 1) % 4]); vc.push(1, 1, 1, 0.12, 0.12, 0.12, 0.12, 0.12, 0.12); }
    const bm = new THREE.MeshBasicMaterial({color: 0x000000, vertexColors: true, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false});
    const bg = new THREE.BufferGeometry().setFromPoints(tri); bg.setAttribute('color', new THREE.Float32BufferAttribute(vc, 3));
    s.beam = new THREE.Mesh(bg, bm); scene.add(s.beam); beamM.push(bm);
  }
  // 깊이 카메라(머리 추적) + 2D 라이다(터치)
  const sensM = new THREE.MeshStandardMaterial({color: 0x26282c, roughness: 0.5}), ledM = new THREE.MeshBasicMaterial({color: 0xffc35a});
  const depthPos = V(0.75, TY - 0.2, 2.2);
  add(new THREE.BoxGeometry(0.2, 0.07, 0.07), sensM, depthPos.toArray(), [0, 0, 0], hw); add(new THREE.SphereGeometry(0.015), ledM, [depthPos.x, depthPos.y - 0.04, depthPos.z], [0, 0, 0], hw);
  const lidars = [V(0, AH + 0.08, 0.05), V(-AW + 0.05, AH + 0.08, 2), V(AW - 0.05, AH + 0.08, 2), V(-AW + 0.1, 0.05, 0.12)];
  for (const p of lidars) { add(new THREE.CylinderGeometry(0.04, 0.04, 0.07, 16), sensM, p.toArray(), [0, 0, 0], hw); add(new THREE.SphereGeometry(0.012), ledM, [p.x, p.y + 0.04, p.z], [0, 0, 0], hw); }
  // 머리 추적 표시 (설명용)
  const trackM = new THREE.LineBasicMaterial({color: 0xffd27a, transparent: true, opacity: 0, fog: false});
  const trackLine = new THREE.Line(new THREE.BufferGeometry().setFromPoints([depthPos, depthPos]), trackM); trackLine.frustumCulled = false; scene.add(trackLine);
  const trackRing = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.007, 8, 48), new THREE.MeshBasicMaterial({color: 0xffd27a, transparent: true, opacity: 0, fog: false})); trackRing.rotation.x = PI / 2; scene.add(trackRing);

  // ---------- off-axis 투영 ----------
  const va = V(), vb = V(), vc = V();
  function offAxis(s, eye) {
    const n = 0.05, f = 120;
    va.copy(s.pa).sub(eye); vb.copy(s.pb).sub(eye); vc.copy(s.pc).sub(eye);
    const k = n / -va.dot(s.vn);
    s.cam.position.copy(eye);
    s.cam.projectionMatrix.makePerspective(s.vr.dot(va) * k, s.vr.dot(vb) * k, s.vu.dot(vc) * k, s.vu.dot(va) * k, n, f);
    s.cam.projectionMatrixInverse.copy(s.cam.projectionMatrix).invert();
    s.cam.updateMatrixWorld();
  }
  // slot(0|1)에 world를 eye 시점으로 그려 넣음. draw(cam, rt, first)
  function project(slot, eye, draw) {
    SURF.forEach((s, i) => { offAxis(s, eye); draw(s.cam, s.rt[slot], i === 0); });
    renderer.setRenderTarget(null);
  }
  // 평균색 읽기 → 반사광·빛 원뿔 색
  const avgRT = new THREE.WebGLRenderTarget(1, 1), buf = new Uint8Array(4);
  const avgQ = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: {tA: {value: null}, tB: {value: null}, uMix, gA, gB},
    vertexShader: `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D tA, tB; uniform float uMix, gA, gB; void main() { gl_FragColor = vec4(mix(texture2D(tA, vec2(0.5), 20.0).rgb * gA, texture2D(tB, vec2(0.5), 20.0).rgb * gB, uMix), 1.0); }`}));
  function spill(mix, a, b) {
    uMix.value = mix; gA.value = a; gB.value = b;
    for (const s of SURF) {
      avgQ.material.uniforms.tA.value = s.rt[0].texture; avgQ.material.uniforms.tB.value = s.rt[1].texture;
      renderer.setRenderTarget(avgRT); avgQ.render(renderer);
      renderer.readRenderTargetPixels(avgRT, 0, 0, 1, 1, buf);
      s.avg.setRGB(buf[0] / 255, buf[1] / 255, buf[2] / 255);
    }
    renderer.setRenderTarget(null);
  }

  // ---------- 관람객 ----------
  const person = await makePerson(personUrl); scene.add(person.g);
  // 옆 전시물을 보고 있는 다른 관람객
  { const by = await makePerson(personUrl.replace('p2_woman_casual', 'p5_young_man')); by.update({x: -0.9, z: 8.2, yaw: -PI / 2, phase: 0, amp: 0, t: 0, headYaw: 0.15, headPitch: -0.05}); scene.add(by.g); var bystander = by; }
  person.g.traverse(o => o.layers.enable(1));
  // 프로젝터에서 본 관람객 실루엣 → 투사면에 드리우는 그림자
  const maskM = new THREE.MeshBasicMaterial({color: 0xffffff, fog: false});
  function castShadows() {
    const bg = scene.background, vis = person.g.visible; scene.background = null; scene.overrideMaterial = maskM; person.g.visible = true; renderer.setClearColor(0x000000, 1);
    for (const s of SURF) { renderer.setRenderTarget(s.srt); renderer.render(scene, s.pcam); }
    renderer.setRenderTarget(null); scene.background = bg; scene.overrideMaterial = null; person.g.visible = vis;
  }

  // 한 화면(layer)을 그리기 전 설정
  function setView({mix = 0, a = 1, b = 1, showPerson = true, beam = 0.35, track = 0, hardware = true, spillK = 1}) {
    uMix.value = mix; gA.value = a; gB.value = b;
    person.g.visible = showPerson; hw.visible = hardware;
    for (const [i, s] of SURF.entries()) {
      s.light.color.copy(s.avg); s.light.intensity = 13 * spillK;
      beamM[i].color.copy(s.avg).multiplyScalar(0.16 * beam).addScalar(0.012 * beam); s.beam.visible = beam > 0.001;
    }
    trackM.opacity = track; trackRing.material.opacity = track; trackLine.visible = trackRing.visible = track > 0.01;
    if (track > 0.01) {
      const h = person.headTop();
      trackLine.geometry.setFromPoints([depthPos, h]); trackRing.position.copy(h).y += 0.1;
    }
  }
  const anchors = {front: V(0, AH, 0), left: V(-AW, AH, 2.6), right: V(AW + 0.05, AH + 0.6, 2.6), floor: V(0.9, 0, 3.6), proj: SURF[0].proj.clone(), projF: SURF[3].proj.clone(), depth: depthPos.clone(), lidar: lidars[0].clone(), ceil: V(-TX, 7.5, TZ1)};
  return {scene, SURF, project, spill, setView, person, uFeet, anchors, castShadows, bystander};
}

// MakeHuman 리그(55 뼈, 애니메이션 없음)를 절차적으로 움직여요: 걷기, 팔 뻗기, 고개 돌리기.
// 뼈마다 "쉬는 자세에서 모델 공간으로 얼마나 돌릴지(D)"를 정하고 부모 순서대로 로컬 회전으로 바꿔요.
async function makePerson(url) {
  const gltf = await new GLTFLoader().loadAsync(url);
  const root = gltf.scene, g = new THREE.Group(); g.add(root);
  const skin = new THREE.MeshStandardMaterial({color: 0xd9a688, roughness: 0.75});
  const hair = new THREE.MeshStandardMaterial({color: 0x2a1d17, roughness: 0.7});
  const shoe = new THREE.MeshStandardMaterial({color: 0xe9e6df, roughness: 0.7});
  const cloth = new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9});
  root.updateMatrixWorld(true);
  let box = new THREE.Box3();
  root.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  const sc = 1.67 / (box.max.y - box.min.y);
  root.scale.multiplyScalar(sc); root.position.y -= box.min.y * sc; root.updateMatrixWorld(true);
  const bones = {}, order = [];
  root.traverse(o => { if (o.isBone) { bones[o.name] = o; order.push(o); } });
  const wp = b => b.getWorldPosition(V());
  if (wp(bones.ball_l).z < wp(bones.foot_l).z) { root.rotation.y += PI; root.updateMatrixWorld(true); } // 앞 = +Z
  root.traverse(o => {
    if (!o.isMesh) return;
    o.frustumCulled = false;
    const n = o.name.toLowerCase();
    if (n.includes('suit')) { // 한 벌 옷: 허리 위는 밝은 상의, 아래는 어두운 바지
      const p = o.geometry.attributes.position, col = new Float32Array(p.count * 3), v = V(), top = new THREE.Color(0xe8e2d6), pants = new THREE.Color(0x2c3444);
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); (v.y > 0.98 ? top : pants).toArray(col, i * 3); }
      o.geometry.setAttribute('color', new THREE.BufferAttribute(col, 3)); o.material = cloth;
    } else o.material = n.includes('ponytail') || n.includes('short') ? hair : n.includes('shoes') ? shoe : skin;
  });
  for (const b of order) {
    b.userData.restQ = b.getWorldQuaternion(new THREE.Quaternion());
    b.userData.restP = wp(b);
    b.userData.parentQ = b.parent.getWorldQuaternion(new THREE.Quaternion());
    b.userData.mq = new THREE.Quaternion(); b.userData.D = new THREE.Quaternion();
  }
  const rp = n => bones[n].userData.restP;
  const dirOf = (a, b) => rp(b).clone().sub(rp(a)).normalize();
  const rest = {};
  for (const sd of ['l', 'r']) { rest['upperarm_' + sd] = dirOf('upperarm_' + sd, 'lowerarm_' + sd); rest['lowerarm_' + sd] = dirOf('lowerarm_' + sd, 'hand_' + sd); }
  const L1 = rp('upperarm_r').distanceTo(rp('lowerarm_r')), L2 = rp('lowerarm_r').distanceTo(rp('hand_r'));
  const eyeH = rp('Head').y + 0.09, IDENT = new THREE.Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0);
  const qx = a => new THREE.Quaternion().setFromAxisAngle(X, a), qy = a => new THREE.Quaternion().setFromAxisAngle(Y, a);
  const fromTo = (a, b) => new THREE.Quaternion().setFromUnitVectors(a, b);
  const inv = new THREE.Quaternion();
  function apply(D) {
    for (const b of order) {
      const pb = b.parent.isBone ? b.parent : null, u = b.userData;
      u.D.copy(D[b.name] || (pb ? pb.userData.D : IDENT));
      u.mq.copy(u.D).multiply(u.restQ);
      b.quaternion.copy(inv.copy(pb ? pb.userData.mq : u.parentQ).invert()).multiply(u.mq);
    }
  }
  // p: {x, z, yaw, phase, amp, t, reach: {w, target(world Vector3)}, headYaw, headPitch}
  function update(p) {
    const A = p.amp, D = {};
    g.position.set(p.x, -0.035 * A * (1 - Math.cos(2 * p.phase)) / 2 - 0.01 + (p.jump || 0) - 0.2 * (p.crouch || 0), p.z); g.rotation.y = p.yaw;
    const breath = 0.012 * Math.sin(p.t * 1.6), sway = 0.02 * Math.sin(p.t * 0.7) * (1 - Math.min(1, A * 4));
    for (const [sd, sg, ph] of [['l', 1, 0], ['r', -1, PI]]) {
      const a = A * Math.sin(p.phase + ph), k = 2.2 * A * Math.max(0, Math.cos(p.phase + ph)) + 0.04;
      const cr = 0.75 * (p.crouch || 0); D['thigh_' + sd] = qx(-a - cr); D['calf_' + sd] = qx(-(a - k) + cr); D['foot_' + sd] = qx(-(a - k) * 0.35);
      const b = -0.75 * A * Math.sin(p.phase + ph) + sway * sg, e = b + 0.22 + 0.5 * A;
      const ua = V(sg * 0.13, -Math.cos(b), Math.sin(b)).normalize(), la = V(sg * 0.07, -Math.cos(e), Math.sin(e)).normalize();
      if (sd === 'r' && p.reach && p.reach.w > 0.001) { // 오른팔 2관절 IK: 어깨 → 손목 목표
        const S = rp('upperarm_r'), T = p.reach.target.clone().sub(g.position).applyAxisAngle(Y, -p.yaw);
        const to = T.clone().sub(S), d = Math.min(to.length(), L1 + L2 - 0.005), n = to.normalize();
        const a1 = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a1 * a1));
        const pole = V(-0.45, -1, -0.25); pole.addScaledVector(n, -pole.dot(n)).normalize();
        const E = S.clone().addScaledVector(n, a1).addScaledVector(pole, h), Wt = S.clone().addScaledVector(n, d);
        ua.lerp(E.clone().sub(S).normalize(), p.reach.w).normalize(); la.lerp(Wt.sub(E).normalize(), p.reach.w).normalize();
      }
      D['upperarm_' + sd] = fromTo(rest['upperarm_' + sd], ua); D['lowerarm_' + sd] = fromTo(rest['lowerarm_' + sd], la);
    }
    const lean = 0.04 * Math.min(1, A * 3) + breath + (p.reach ? 0.08 * p.reach.w : 0) + 0.3 * (p.crouch || 0);
    D.pelvis = IDENT; D.spine_01 = qx(lean * 0.4); D.spine_02 = qx(lean * 0.7); D.spine_03 = qy(p.headYaw * 0.2).multiply(qx(lean));
    D.neck_01 = qy(p.headYaw * 0.55).multiply(qx(p.headPitch * 0.45)); D.Head = qy(p.headYaw).multiply(qx(p.headPitch));
    apply(D);
  }
  const headTop = () => V(g.position.x, eyeH + 0.14, g.position.z);
  return {g, update, eyeH, headTop};
}
