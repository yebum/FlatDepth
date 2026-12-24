# 기존 장면 페이지(morph / transition / interaction .html)에서 장면 코드를 잘라 film/worlds.js 모듈로 만들어요.
# 영상용 수정(나의 방 가구, TOUCH ME 디자인, 블록 0.125m 통일, 터치 물결·분해·초록 물결 연출, 바닥 무너짐)은 여기서 덧입혀요.
# 원본 html, variants_room.js, variants_sign.js 를 고치면 다시 실행: python film/build_worlds.py
# shortcut: 줄 번호로 자름 (아래 assert가 경계를 확인). 원본 구조가 바뀌면 번호를 고쳐야 해요.
import os

here = os.path.dirname(os.path.abspath(__file__))
src = os.path.dirname(here)

def text(name): return open(os.path.join(src, name), encoding='utf8').read()
def lines(name): return text(name).split('\n')

def cut(L, a, b, first, last):
    seg = L[a - 1:b]
    assert seg[0].startswith(first), (a, seg[0][:60])
    assert seg[-1].startswith(last), (b, seg[-1][:60])
    return '\n'.join(seg)

def rep(s, a, b):
    assert a in s, a
    return s.replace(a, b)

ROOM = text('variants_room.js')   # furnitureMy() + const furniture
SIGN = text('variants_sign.js')   # SIGNS, touchSign()

# ================= 장면 1 + 2 (morph) =================
morph = cut(lines('morph.html'), 28, 385, 'let seed = 7;', '}')
morph = rep(morph, 'function furniture() {', 'function furnitureLiving() {')
morph = rep(morph, 'function touchSign(z, rgb, dark = false) {', 'function touchSignOrig(z, rgb, dark = false) {')
morph = rep(morph, '// 투사 안 되는 3m 위', ROOM + '\n' + SIGN + '\n// 투사 안 되는 3m 위')
# 회색 블록 0.125m로 통일

# ================= 장면 2 → 3 (transition) =================
t = lines('transition.html')
trans = '\n'.join([
    cut(t, 30, 34, 'const W = 1920', 'const tfOf'),
    cut(t, 44, 139, 'let seed = 7;', '}'),
    ROOM, 'furniture();',
    cut(t, 180, 290, '// 가구별', '})();'),
    cut(t, 296, 402, 'const bgGrey', '}'),
])
trans = rep(trans, 'furn[furn.length - 3]', 'furn[furn.length - 1]')  # 러그 = 마지막 항목
# 블록 0.125m로 통일
# 분해: 터치 지점에서 소용돌이 순서로 차례차례 떠남 (옆벽·바닥은 정면 벽 쪽부터 입구 쪽으로)
trans = rep(trans, "const td = kind === 'front' ? T_BREAK + d * 0.45 + r[4] * 0.5 : T_BREAK + 1.0 + r[4] * 2.5;",
    "const ang = (Math.atan2(pos[1] - TP.y, pos[0] - TP.x) / (2 * Math.PI) + 1) % 1;\n"
    "  const td = kind === 'front' ? T_BREAK + d * 0.95 + 0.55 * ang + r[4] * 0.2 : T_BREAK + 1.2 + pos[2] * 0.75 + r[4] * 0.6;\n"
    "  const gj = 0.5 * (0.5 + 0.5 * Math.sin(pos[0] * 2.7 + pos[1] * 3.3 + pos[2] * 1.9)) + 0.35 * r[1]; // 초록 물결 시차 (경계가 들쑥날쑥)")
trans = rep(trans, 'td, dur: 6 + r[2] * 3, tgt: flyTarget(r), r, green: false});', 'td, gj, dur: 4.6 + r[2] * 2, tgt: flyTarget(r), r, green: false});')
trans = rep(trans, 'out.lerpVectors(from, to, e); out.y += 0.25 * Math.sin(a * 5 + ph) * (1 - a); out.x += 0.15 * Math.sin(a * 4 + ph * 2) * (1 - a);',
    'out.lerpVectors(from, to, e);\n  const sw = 0.75 * Math.sin(Math.PI * a) * (1 - 0.5 * a), th = 4.5 * a + ph; // 소용돌이 흐름을 타고\n  out.x += sw * Math.cos(th); out.y += 0.7 * sw * Math.sin(th) + 0.35 * sw;')
trans = rep(trans, "flyPos(b.m.position, tmpW, b.tgt, a, r[3] * 6);", "flyPos(b.m.position, tmpW, b.tgt, a, b.td * 1.6);")
trans = rep(trans, 'td: T_BREAK + 0.9 + r[0] * 1.4 /* 날아가기 시작 */, dur: 6.5 + r[1] * 2.5,', 'td: T_BREAK + 0.8 + c.z * 0.75 + r[0] * 0.4 /* 정면 벽 쪽부터 차례로 */, dur: 5 + r[1] * 2,')
# 터치 물결: 작게 시작 → 점점 크게 → 방 전체로
trans = rep(trans,
    "      const R1 = 1.9 * tt, R2 = 1.9 * (tt - 0.9), R3 = 1.9 * (tt - 1.8);\n"
    "      const ringW = 0.35 * (1 + 0.15 * b.d);\n"
    "      off = ss(0, 0.4, tt) * Math.exp(-b.d * 0.08) * (0.5 * gauss(b.d - R1, ringW) + 0.36 * gauss(b.d - R2, ringW) + 0.26 * gauss(b.d - R3, ringW) - 0.38 * gauss(b.d, 0.8) * ss(0, 0.6, tt))\n"
    "        + 0.1 * Math.sin(5 * b.d - 5 * t) * ss(2.4, 3.4, t);",
    "      const t2 = Math.max(0, tt - 0.8), t3 = Math.max(0, tt - 1.5);\n"
    "      const R1 = 0.8 * tt + 0.22 * tt * tt, R2 = 1.4 * t2 + 0.3 * t2 * t2, R3 = 2.4 * t3;\n"
    "      const ringW = 0.3 * (1 + 0.12 * b.d);\n"
    "      off = 0.09 * gauss(b.d - R1, ringW) * ss(0, 0.5, tt) + 0.22 * gauss(b.d - R2, ringW) * ss(0, 0.4, t2) + 0.4 * gauss(b.d - R3, ringW * 1.25) * ss(0, 0.4, t3)\n"
    "        - (0.05 + 0.2 * ss(0.8, 2.2, tt)) * gauss(b.d, 0.7) * ss(0, 0.8, tt)\n"
    "        + 0.12 * Math.sin(4 * b.d - 4.5 * t) * ss(3.3, 4.2, t);")
# 초록 물결: 블록마다 시차
trans = rep(trans, 'const tf = tfOf(b.base.z);', 'const tf = tfOf(b.base.z) + b.gj;')
trans = rep(trans, 'const g = t >= tfOf(b.m.position.z); if (g !== b.green)', 'const g = t >= tfOf(b.m.position.z) + b.gj; if (g !== b.green)')
trans = rep(trans, 'cblocks.push({m, tf: tfOf(z), green: false}); return m; };',
    "cblocks.push({m, tf: tfOf(z) + 0.45 * (0.5 + 0.5 * Math.sin(x * 2.7 + y * 3.3 + z * 0.9)) + 0.4 * rnd(), green: false, base: m.position.clone(), rot,\n"
    "      n: Math.abs(x) > 2.5 ? [-Math.sign(x), 0] : y < 0 ? [0, 1] : y > 3.2 ? [0, -1] : [0, 0], r: [rnd(), rnd(), rnd(), rnd()]}); return m; };")
# 복도(정면에 보이는 벽·바닥·천장)도 초록이 되면 들쑥날쑥했다가 가라앉음
trans = rep(trans, 'for (const c of cblocks) { const g = t >= c.tf; if (g !== c.green) { setLook(c.m, g); c.green = g; } }',
    "for (const c of cblocks) {\n"
    "    const g = t >= c.tf; if (g !== c.green) { setLook(c.m, g); c.green = g; }\n"
    "    const J = ss(c.tf, c.tf + 1.2, t) * (1 - calmK);\n"
    "    if (J > 0.001 || c.moved) {\n"
    "      const big = c.r[3] < 0.12 ? 1 : 0, o = J * (0.1 + 0.4 * big) * (0.6 * Math.sin(t * (0.6 + c.r[0] * 0.7) + c.r[1] * 6) + 0.5 + 0.5 * big), rk = J * (0.08 + 0.3 * big);\n"
    "      c.m.position.set(c.base.x + c.n[0] * o, c.base.y + c.n[1] * o, c.base.z);\n"
    "      c.m.rotation.set(c.rot[0] + rk * Math.sin(t * 0.7 + c.r[0] * 9), c.rot[1] + rk * Math.sin(t * 0.6 + c.r[1] * 9), c.rot[2] + rk * Math.sin(t * 0.5 + c.r[2] * 9));\n"
    "      c.moved = J > 0.001;\n"
    "    }\n"
    "  }")

# ================= 초록 인터랙션 (interaction) =================
i = lines('interaction.html')
inter = '\n'.join([
    cut(i, 25, 30, 'const scene = new THREE.Scene()', 'const rnd'),
    cut(i, 32, 165, '// ----------', 'const handLight'),
    cut(i, 186, 257, '// ----------', '}'),
])
# 도형이 나타나고 사라짐(objK) + 방 안으로 들어오는 도형 하나 추가
inter = rep(inter, 'o.g.scale.setScalar(o.size);', '{ const cy = tr / 15 + o.ph * 0.61, u = cy - Math.floor(cy); /* 15초 주기로 벽에서 나왔다가(4.5초) 떠다니고 다시 벽으로 들어감(4.5초). 물체마다 시차 */ const a = Math.min(ss(0, 1, objK * 1.55 - (o.ph % 2.59) * 0.2), ss(0, 1, Math.min(u, 1 - u) / 0.3)), sd = (Math.round(o.ph / 0.37) + Math.floor(cy)) % 2 ? 1 : -1; /* 벽 밖에서 들어오고 벽 밖으로 나감 (크기는 그대로) */ o.g.scale.setScalar(o.size * (1 - 0.65 * ss(0.3, 2.8, o.g.position.z + world.position.z)) * (0.3 + 0.7 * ss(1.0, 3.4, Math.hypot(o.g.position.x - uEye.value.x, o.g.position.y - uEye.value.y, o.g.position.z + world.position.z - uEye.value.z)))); /* 방 안쪽(입구 쪽)으로 올수록 작게: 3인칭 화면을 덮지 않도록 */ o.g.visible = a > 0.001; o.g.position.x += (sd * (3.5 + (o.rad || 1)) - o.g.position.x) * (1 - a); }')
inter = rep(inter, "t => [3.6 * Math.sin(t * 0.3 + 1), 1.0, -18], 0.3],",
            "t => [3.6 * Math.sin(t * 0.3 + 1), 1.0, -18], 0.3],\n"
            "    [new THREE.IcosahedronGeometry(0.27), 0x22d3c5, [3, 3], t => [0.9 * Math.sin(t * 0.4 + 0.5), 1.45 + 0.25 * Math.sin(t * 0.5), -2.4 + 3.0 * (0.5 + 0.5 * Math.sin(t * 0.33 - 1.2))], 0.6], // 복도에서 방 안으로")
# 벽 블록 0.125m로 통일
inter = rep(inter, "dyn.push({kind: 'wall', s, y, z, off: 0});", "dyn.push({kind: 'wall', s, y, z, off: 0, pit: 0});")
# 셰이더: 전체 밝기(uGain), 깊은 곳은 검정, 서 있는 자리는 밝게, 선 굵기
inter = rep(inter, 'uniforms: {uEye, uCell: {value: 0.125}},', 'uniforms: {uEye, uCell: {value: 0.125}, uFeet, uGain, uSink},')
inter = rep(inter, 'const gridMat = new THREE.ShaderMaterial({', 'const uFeet = {value: new THREE.Vector2(0, 9)}, uGain = {value: 0.56}, uSink = {value: 0};\nconst gridMat = new THREE.ShaderMaterial({')
inter = rep(inter, 'uniform vec3 uEye; uniform float uCell;', 'uniform vec3 uEye; uniform float uCell, uGain, uSink; uniform vec2 uFeet;')
inter = rep(inter, 'float we = mix(0.0042, 0.0009, k), wg = we * 0.55;', 'float we = mix(0.0029, 0.0009, k), wg = we * 0.55;')
inter = rep(inter, 'gl_FragColor = vec4(mix(face, col, line), 1.0);',
    "float kd = mix(1.0, 0.45, smoothstep(0.15, 1.1, uSink - vW.y));              // 깊을수록 조금 어둡게\n"
    "      face += vec3(0.02, 0.26, 0.09) * exp(-edge / 0.014) * 0.3 * bright; // 선 주변의 은은한 빛\n"
    "      float nf = 0.0;\n"
    "      face += vec3(0.02, 0.2, 0.07) * nf; col *= 1.0 + 1.4 * nf;\n"
    "      gl_FragColor = vec4(mix(face, col, line) * kd * uGain, 1.0);")

# ---- 3차 수정: 블록 0.25m로 통일(잔격자 0.125m), 옆벽을 정면(복도) 느낌으로, 바닥 가운데 빛 타일 삭제 ----
trans = rep(trans, 'const BF = 0.125;', 'const BF = 0.25;')
trans = rep(trans, 'for (let i = 0; i < 36; i++) for (let j = 0; j < 24; j++) {', 'for (let i = 0; i < 18; i++) for (let j = 0; j < 12; j++) {')
trans = rep(trans, 'const greyFine = greyMat(1, 1), cyberFine = cyberMat(1, 1);', 'const greyFine = greyMat(2, 2), cyberFine = cyberMat(2, 2);')
trans = rep(trans, 'const rk = J * (0.1 + 0.35 * big);', 'const rk = J * (0.04 + 0.35 * big);')
trans = rep(trans, 'rk = J * (0.08 + 0.3 * big);', 'rk = J * (0.04 + 0.35 * big);')
trans = rep(trans, "const deep = b.kind !== 'front' ? 1 - 0.75 * J : 1;", 'const deep = 1;')
morph = rep(morph, '  for (let z = -0.5; z > -36; z -= 1) bar(new THREE.BoxGeometry(0.45, 0.015, 0.5), [0, 0.01, z]);', '')
trans = rep(trans, '  for (let z = -0.5; z > -36; z -= 1) bar(new THREE.BoxGeometry(0.45, 0.015, 0.5), [0, 0.01, z], [0.25, 1.3, 0.4]);', '')
inter = rep(inter, 'for (let z = -2.5; z > ZF; z -= 1) bar(new THREE.BoxGeometry(0.45, 0.015, 0.5), [0, 0.01, z], [0.25, 1.3, 0.4]);', '')
inter = rep(inter, 'const FC = 0.125; // 바닥 칸', 'const FC = 0.25; // 바닥 칸')
inter = rep(inter, "for (let i = 0; i < 36; i++) for (let z = ZN - FC / 2; z > ZF; z -= FC) dyn.push({kind: 'floor'", "for (let i = 0; i < 18; i++) for (let z = ZN - FC / 2; z > ZF; z -= FC) dyn.push({kind: 'floor'")
# 바닥 구덩이: 검정으로 빼지 않고 계단 면에 명암이 남게
inter = rep(inter, '0.9 * smoothstep(0.0, 1.5, -vW.y)', '0.4 * smoothstep(0.0, 1.6, uSink - vW.y)')
inter = rep(inter, 'vec3 face = vec3(0.012, 0.075, 0.03) * shade * mix(1.0, 0.15, k);', 'vec3 face = vec3(0.022, 0.135, 0.055) * shade * mix(1.0, 0.15, k);')

# ---- 4차 수정: 방(정면·옆벽·바닥)과 복도 모두 "기본 2×2 블록 + 4개가 붙은 4×4 덩어리"가 섞이게 ----
# 방: 0.5m 칸의 블록 4개 중 절반가량은 한 덩어리(같은 난수, 덩어리 중심으로 회전). 낱개 블록은 움직임을 줄임
trans = rep(trans, "const base = new THREE.Vector3(...pos), d = base.distanceTo(TP), r = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];",
    "const base = new THREE.Vector3(...pos), r0 = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];\n"
    "  const ax = kind === 'side' ? [1, 2] : kind === 'front' ? [0, 1] : [0, 2], cc = base.clone();\n"
    "  for (const a of ax) cc.setComponent(a, (Math.floor(pos[a] / 0.5 + 1e-6) + 0.5) * 0.5);\n"
    "  const ck = kind + (pos[0] < 0) + ax.map(a => cc.getComponent(a)).join(','), cl = clusters[ck] ??= {r: r0, on: r0[0] < 0.55};\n"
    "  const r = cl.on ? cl.r : r0, pv = cl.on ? cc : null, d = (pv || base).distanceTo(TP);\n"
    "  if (pv) pos = cc.toArray();")
trans = rep(trans, 'function addBlock(', 'const clusters = {};\nfunction addBlock(')
trans = rep(trans, 'tgt: flyTarget(r), r, green: false});', 'tgt: flyTarget(r), r, pv, green: false});')
trans = rep(trans, 'off += J * (0.12 + 0.45 * big) * (', 'off += J * (b.pv ? 1 : 0.3) * (0.12 + 0.45 * big) * (')
trans = rep(trans, 'const rk = J * (0.04 + 0.35 * big);', 'const rk = J * (b.pv ? 1 : 0.3) * (0.04 + 0.35 * big);')
trans = rep(trans, "      b.m.position.copy(b.base).addScaledVector(b.n, off);\n      b.m.scale.set(b.kind === 'side' ? deep : 1",
    "      b.m.position.copy(b.base).addScaledVector(b.n, off);\n"
    "      if (b.pv && rk > 1e-4) b.m.position.sub(b.pv).applyEuler(b.m.rotation).add(b.pv); // 덩어리 중심으로 함께 회전\n"
    "      b.m.scale.set(b.kind === 'side' ? deep : 1")
# 복도: 0.5m 블록의 절반은 0.25m 블록 4개로 나눔
trans = rep(trans, 'const cb = (x, y, z, sx, sy, sz, rot = [0, 0, 0]) => { const m = part(new THREE.BoxGeometry(sx, sy, sz), greyCorr, [x, y, z], rot, corridor); m.userData.cyber = cyberCorr;',
    "const greyCorr2 = greyCorr.clone(); greyCorr2.map = gridTex('#ffffff', '#8a8a8a', 3, 2, 2);\n"
    "  const cb4 = (x, y, z, sx, sy, sz, ax) => { if (rnd() < 0.5) return cb(x, y, z, sx, sy, sz);\n"
    "    for (const i of [-1, 1]) for (const j of [-1, 1]) { const p = [x, y, z], q = [sx, sy, sz]; p[ax[0]] += i * q[ax[0]] / 4; p[ax[1]] += j * q[ax[1]] / 4; q[ax[0]] /= 2; q[ax[1]] /= 2; cb(...p, ...q, [0, 0, 0], true); } };\n"
    "  const cb = (x, y, z, sx, sy, sz, rot = [0, 0, 0], small = false) => { const m = part(new THREE.BoxGeometry(sx, sy, sz), small ? greyCorr2 : greyCorr, [x, y, z], rot, corridor); m.userData.cyber = small ? cyberBlock : cyberCorr;")
trans = rep(trans, 'for (const s of [-1, 1]) for (let y = 0.25; y < 3; y += 0.5) cb(s * 2.75, y, zc, 1, 0.5, 0.5);\n    for (let x = -2; x <= 2; x += 0.5) { cb(x, -0.25, zc, 0.5, 0.5, 0.5); cb(x, 3.25, zc, 0.5, 0.5, 0.5); }\n  }\n  const bar',
    'for (const s of [-1, 1]) for (let y = 0.25; y < 3; y += 0.5) cb4(s * 2.75, y, zc, 1, 0.5, 0.5, [1, 2]);\n    for (let x = -2; x <= 2; x += 0.5) { cb4(x, -0.25, zc, 0.5, 0.5, 0.5, [0, 2]); cb4(x, 3.25, zc, 0.5, 0.5, 0.5, [0, 2]); }\n  }\n  const bar')
trans = rep(trans, 'green: false, base: m.position.clone(), rot,', 'green: false, small, base: m.position.clone(), rot,')
trans = rep(trans, 'o = J * (0.1 + 0.4 * big) * (', 'o = J * (c.small ? 0.3 : 1) * (0.1 + 0.4 * big) * (')
trans = rep(trans, 'rk = J * (0.04 + 0.35 * big);\n      c.m.position', 'rk = J * (c.small ? 0.3 : 1) * (0.04 + 0.35 * big);\n      c.m.position')

# ---- 5차 수정: 회색 단계 생략. 일상 방(색 그대로)이 박스로 분리되어 날아가고 초록이 됨. 초록 시작을 1초 당김 ----
trans = rep(trans, 'T_G0 = 6.0, T_CALM = 12, T_SETTLED = 14;', 'T_G0 = 5.0, T_CALM = 11, T_SETTLED = 13;')
trans = rep(trans, '// ---------- 방 (장면 2 구조',
    "const noiseT = canvasTex(512, (g, s) => { const img = g.createImageData(s, s); for (let i = 0; i < s * s; i++) { const v = 205 + Math.random() * 50; img.data.set([v, v, v, 255], i * 4); } g.putImageData(img, 0, 0); });\n"
    "const colM = (hex, {fuzz = true, rep = [4, 4], rough = 0.8, emis = 0, side = THREE.FrontSide} = {}) => fuzz\n"
    "  ? new THREE.MeshStandardMaterial({color: hex, roughness: 1, map: noiseT, bumpMap: noiseT, bumpScale: 2, side})\n"
    "  : new THREE.MeshStandardMaterial({color: hex, roughness: rough, emissive: emis ? hex : 0, emissiveIntensity: emis, side});\n"
    "const colWall = colM(0x8c8ff0), colFloor = colM(0xf09a8a);\n"
    "// ---------- 방 (장면 2 구조")
trans = rep(trans, 'const M = (hex, {rep = [4, 4], side = THREE.FrontSide} = {}) => Object.assign(greyMat(rep[0] * 2, rep[1] * 2), {side});', 'const M = colM;')
trans = rep(trans, 'const m = part(new THREE.BoxGeometry(...size), gm, pos); m.userData.cyber = cm;', "const m = part(new THREE.BoxGeometry(...size), kind === 'floor' ? colFloor : colWall, pos); m.userData.cyber = cm;")
trans = rep(trans, 'return r < 0.12 ? 0.02 : r < 0.24 ? -0.015 : 0; };', 'return 0; };')
trans = rep(trans, 'const lineGrey = new THREE.LineBasicMaterial({color: 0x1a1a1a});', 'const lineGrey = new THREE.LineBasicMaterial({color: 0x1a1a1a, visible: false});')
trans = rep(trans, 'const [y0, y1] = WY, fm = greyMat(4, 4);', 'const [y0, y1] = WY, fm = colM(0xfaf1e6, {fuzz: false, rough: 0.6});')
trans = rep(trans, "greyCorr = new THREE.MeshStandardMaterial({color: 0xf6f4f0, roughness: 0.75, map: gridTex('#ffffff', '#8a8a8a', 3, 4, 4)});", 'greyCorr = new THREE.MeshStandardMaterial({color: 0xf7f0e6, roughness: 0.7});')
trans = rep(trans, "greyCorr2.map = gridTex('#ffffff', '#8a8a8a', 3, 2, 2);", '')
trans = rep(trans, 'new THREE.HemisphereLight(0xffffff, 0x8a8a8a, 0.8)', 'new THREE.HemisphereLight(0xfff4ee, 0xe8a898, 1.05)')
trans = rep(trans, 'const fill = new THREE.DirectionalLight(0xffffff, 0.9);', 'const fill = new THREE.DirectionalLight(0xffffff, 0.3);')
trans = rep(trans, 'const sun = new THREE.DirectionalLight(0xffffff, 3.4);', 'const sun = new THREE.DirectionalLight(0xfff0dc, 5.0);')
trans = rep(trans, 'sun.intensity = 3.4 * (1 - breakK * 0.4) * (1 - darkK); hemi.intensity = 0.8 * (1 - darkK) + 0.05; fill.intensity = 0.9 * (1 - darkK);',
    'sun.intensity = 5.0 * (1 - breakK * 0.4) * (1 - darkK); hemi.intensity = 1.05 * (1 - darkK) + 0.05; fill.intensity = 0.3 * (1 - darkK);')

# ---- 6차 수정: 분해 연출 3가지 (?look=1|2|3, 기본 2). 물건마다 0.1m 칸 단위로 착착착 바뀜 ----
#   1 = 색 그대로   2 = 색 위에 흰 격자   3 = 흰 클레이 질감 + 검은 격자.  초록으로 바뀔 때도 같은 칸 단위 전환
trans = rep(trans, 'const colM = (hex, {', 'const colM0 = (hex, {')
trans = rep(trans, 'const colWall = colM(0x8c8ff0), colFloor = colM(0xf09a8a);',
    "const uGridR = {value: 0}, uT = {value: 0}, uLook = {value: +(new URLSearchParams(location.search).get('look') || 2)};\n"
    "const colM = (hex, o = {}) => { const m = colM0(hex, o), rp = o.rep || [4, 4];\n"
    "  m.onBeforeCompile = sh => { Object.assign(sh.uniforms, {uGridR, uT, uLook, uRoom: {value: o.room ?? 1}, uRep: {value: new THREE.Vector2(rp[0] * 2, rp[1] * 2)}});\n"
    "    sh.vertexShader = 'varying vec2 vGUv; varying vec3 vLP, vObjO;\\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\\n  vGUv = uv; vLP = position; vObjO = modelMatrix[3].xyz;');\n"
    "    sh.fragmentShader = 'uniform float uGridR, uLook, uT, uRoom; uniform vec2 uRep; varying vec2 vGUv; varying vec3 vLP, vObjO;\\n' + sh.fragmentShader.replace('#include <map_fragment>', `\n"
    "  vec2 gu = vGUv * uRep, gd = abs(fract(gu - 0.5) - 0.5), gq = gd / max(fwidth(gu), vec2(1e-5));\n"
    "  float wgl = 1.0 - smoothstep(0.7, 1.7, min(gq.x, gq.y));\n"
    "  float cd = distance((floor(vLP / 0.1) + 0.5) * 0.1, vec3(-0.2, 0.18, 0.12));        // 칸 중심 → 시작 모서리 거리\n"
    "  float wp = vObjO.z < -0.35 ? 1.0 : clamp((uGridR - distance(vObjO, vec3(0.0, 1.24, 0.0))) / 1.5, 0.0, 1.0);\n"
    "  float wrv = step(cd, floor(wp * 12.0 + 0.001) / 12.0 * 1.9) * step(0.001, wp) * step(0.001, uGridR) * step(1.5, uLook) * uRoom;\n"
    "  float tg = (vObjO.z < 0.0 ? 5.0 + 2.5 * clamp((vObjO.z + 36.0) / 36.0, 0.0, 1.0) : 7.5 + vObjO.z * 0.4) + 0.25 * (0.5 + 0.5 * sin(vObjO.x * 2.7 + vObjO.y * 3.3 + vObjO.z * 1.9));\n"
    "  float pg = clamp((uT - tg) / 0.45, 0.0, 1.0), wgr = step(cd, floor(pg * 8.0 + 0.001) / 8.0 * 1.9) * step(0.001, pg); // 초록 전환\n"
    "  if (uLook > 2.5) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.93), wrv);\n"
    "  #include <map_fragment>\n"
    "  if (uLook > 2.5) diffuseColor.rgb *= 1.0 - 0.9 * wgl * wrv;\n"
    "  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.002, 0.007, 0.003), wgr);`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n"
    "  if (uLook < 2.5) totalEmissiveRadiance += vec3(0.85) * wgl * wrv; else totalEmissiveRadiance *= 1.0 - wrv;\n"
    "  float ggl = max(wgl, 1.0 - smoothstep(0.02, 0.035, min(gd.x, gd.y)));\n"
    "  totalEmissiveRadiance = mix(totalEmissiveRadiance, vec3(0.024, 1.0, 0.107) * 0.3 * ggl, wgr);`); };\n"
    "  m.customProgramCacheKey = () => 'wgrid'; return m; };\n"
    "const colWall = colM(0x8c8ff0, {rep: [1, 1]}), colFloor = colM(0xf09a8a, {rep: [1, 1]});")
trans = rep(trans, 'function update(t) {\n  const calmK', 'function update(t) {\n  uT.value = t; uGridR.value = t < T_BREAK - 0.3 ? 0 : 1.3 * (t - T_BREAK + 0.3) + 6 * ss(T_BREAK + 1.5, T_BREAK + 4.5, t);\n  const calmK')
# 복도도 같은 재질(칸 단위 초록 전환). 흰 격자·클레이는 방에만
trans = rep(trans, 'greyCorr = new THREE.MeshStandardMaterial({color: 0xf7f0e6, roughness: 0.7});', 'greyCorr = colM(0xf7f0e6, {fuzz: false, rough: 0.7, rep: [2, 2], room: 0});')
trans = rep(trans, 'const greyCorr2 = greyCorr.clone();', 'const greyCorr2 = colM(0xf7f0e6, {fuzz: false, rough: 0.7, rep: [1, 1], room: 0});')
# 실제 초록 재질로 바꾸는 시점은 칸 전환이 끝난 뒤로
trans = rep(trans, 'const g = t >= tfOf(b.m.position.z) + b.gj; if (g !== b.green)', 'const g = t >= tfOf(b.m.position.z) + b.gj + 0.75; if (g !== b.green)')
trans = rep(trans, 'const g = t >= c.tf; if (g !== c.green)', 'const g = t >= c.tf + 0.75; if (g !== c.green)')
trans = rep(trans, 'const g = t >= tfOf(frames.position.z - 0.15); if', 'const g = t >= tfOf(frames.position.z - 0.15) + 1.2; if')
trans = rep(trans, 'const g = t >= tfOf(f.g.position.z); if (g !== f.green)', 'const g = t >= tfOf(f.g.position.z) + 1.2; if (g !== f.green)')

# ---- 7차 수정: 떠다니는 도형 → 방에 있던 가구 (film/float_furniture.js) ----
_a = inter.index('  // [모양, 색, 격자 반복'); _b = inter.index('  defs.forEach(([geo, color, rep, path, spin], i) => {')
inter = inter[:_a] + text('film/float_furniture.js') + inter[_b:]
inter = rep(inter, 'new THREE.MeshStandardMaterial({color, roughness: 0.3, metalness: 0.1, emissive: color, emissiveIntensity: 0.12})', 'new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.45})')
inter = rep(inter, 'size: i === 5 ? 1.0 : 1.7});', 'size: defs[i][5]});')
# 회색 격자 모습 → 물체 색 그대로 + 흰 격자선
inter = rep(inter, 'new THREE.MeshStandardMaterial({color: 0xdedede, roughness: 0.85, map: tex(...rep)})', 'new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.6, emissive: 0xffffff, emissiveIntensity: 0.9, emissiveMap: texW(...rep)})')
inter = rep(inter, 'const tex = (rx, ry) => {', """const texW = (rx, ry) => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
  const tex = (rx, ry) => {""")
inter = rep(inter, 'mk(new THREE.LineBasicMaterial({color: 0x1a1a1a}), u1)', 'mk(new THREE.LineBasicMaterial({color: 0xffffff}), u1)')
inter = rep(inter, 'size: defs[i][5]});', 'size: defs[i][5], wc: WIRE[i % WIRE.length]});')
inter = rep(inter, 'o.wl.material.color.setRGB(0.35 * k * 1.6, 1.9 * k * 1.6, 0.6 * k * 1.6);', '{ const kk = (0.4 + 0.6 * k) * 2.3; o.wl.material.color.setRGB(o.wc[0] * kk, o.wc[1] * kk, o.wc[2] * kk); }')

# ---- 8차 수정: 떠다니는 물체를 절반 속도로. 무지개 그리드 시안(?grid=rainbow: 눈에서 먼 정도에 따라 색상이 바뀜) ----
inter = rep(inter, 'function updateObjs(t) {', 'function updateObjs(tr) {\n  const t = tr * 0.5; // 움직임만 느리게 (모습 전환 속도는 그대로)')
inter = rep(inter, 'const c = t * 0.35 + o.ph,', 'const c = tr * 0.35 + o.ph,')
inter = rep(inter, 'uGain = {value: 0.56}, uSink = {value: 0};', "uGain = {value: 0.56}, uSink = {value: 0}, uRain = {value: new URLSearchParams(location.search).get('grid') === 'rainbow' ? 1 : 0};")
inter = rep(inter, 'uFeet, uGain, uSink},', 'uFeet, uGain, uSink, uRain},')
inter = rep(inter, 'uniform float uCell, uGain, uSink; uniform vec2 uFeet;', 'uniform float uCell, uGain, uSink, uRain; uniform vec2 uFeet;\n    vec3 hsv(float h, float s, float v) { vec3 p = abs(fract(vec3(h) + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0); return v * mix(vec3(1.0), clamp(p - 1.0, 0.0, 1.0), s); }')
inter = rep(inter, 'vec3 col = vec3(0.3, 1.35, 0.45) * bright;', 'vec3 col = vec3(0.3, 1.35, 0.45) * bright;\n      if (uRain > 0.5) { col = hsv(fract(0.45 - dist * 0.05), 0.85, 1.7) * mix(1.0, 0.45, pow(k, 0.8)); face = col * 0.012 * shade; }')

# ---- 9차 수정: 초록 공간을 더 쨍하게. 면은 거의 검정, 선은 밝은 라임, 박스 면마다 명암 차이를 크게 ----
inter = rep(inter, 'vec3 face = vec3(0.022, 0.135, 0.055) * shade * mix(1.0, 0.15, k);', 'vec3 face = vec3(0.003, 0.03, 0.008) * shade * mix(1.0, 0.15, k);')
inter = rep(inter, 'float shade = vN.y > 0.5 ? 1.0 : vN.y < -0.5 ? 0.35 : 0.6;', 'float shade = vN.y > 0.5 ? 1.0 : vN.y < -0.5 ? 0.12 : abs(vN.x) > 0.5 ? 0.5 : 0.2;')
inter = rep(inter, 'vec3 col = vec3(0.3, 1.35, 0.45) * bright;', 'vec3 col = vec3(0.2, 1.8, 0.1) * bright;')
inter = rep(inter, 'face += vec3(0.02, 0.26, 0.09) * exp(-edge / 0.014) * 0.3 * bright;',
    'face += vec3(0.01, 0.3, 0.04) * exp(-edge / 0.016) * 0.28 * bright;\n'
    '      face += vec3(0.001, 0.04, 0.006) * (1.0 - smoothstep(0.0, 2.4, vW.y - uSink)) * step(abs(vN.y), 0.5) * mix(1.0, 0.15, k); // 벽 아래쪽이 은은하게 밝음')
inter = rep(inter, 'uGain = {value: 0.56}', 'uGain = {value: 0.72}')
trans = rep(trans, 'color: 0x07140a, roughness: 0.55, metalness: 0.2, emissive: 0x2bff5c, emissiveIntensity: 0.28', 'color: 0x020803, roughness: 0.55, metalness: 0.2, emissive: 0x39ff14, emissiveIntensity: 0.6')
trans = rep(trans, 'new THREE.Color(0.3, 1.6, 0.45), toneMapped: false});', 'new THREE.Color(0.22, 1.9, 0.12), toneMapped: false});')
trans = rep(trans, 'ghemi.intensity = 0.35 * darkK; gtop.intensity = 0.9 * darkK;', 'ghemi.intensity = 0.1 * darkK; gtop.intensity = 0.3 * darkK;')
trans = rep(trans, 'p.intensity = (6 * (1 - g) + 5 * g)', 'p.intensity = (6 * (1 - g) + 2 * g)')
trans = rep(trans, 'vec3(0.024, 1.0, 0.107) * 0.3 * ggl', 'vec3(0.04, 1.0, 0.012) * 0.6 * ggl')
trans = rep(trans, 'vec3(0.002, 0.007, 0.003), wgr);', 'vec3(0.0006, 0.003, 0.001), wgr);')

# ---- 10차 수정: 시안 ?grid=ice — 검은 면 + 흰빛 도는 파란 선. 가까운 선은 굵게, 먼 선은 가늘게. 바닥과 벽이 만나는 곳·터치 지점에 빛 ----
inter = rep(inter, 'uGain = {value: 0.72}', "uIce = {value: new URLSearchParams(location.search).get('grid') === 'ice' ? 1 : new URLSearchParams(location.search).get('grid') === 'blueprint' ? 2 : (new URLSearchParams(location.search).get('grid') || 'neon') === 'neon' ? 3 : 0}, uZ = {value: 0}, uRefl = {value: 0}, tRefl = {value: null}, uRes = {value: new THREE.Vector2(1, 1)}, uGain = {value: 0.72}")
inter = rep(inter, 'uFeet, uGain, uSink, uRain},', 'uFeet, uGain, uSink, uRain, uIce, uZ, uRefl, tRefl, uRes},')
inter = rep(inter, 'uniform float uCell, uGain, uSink, uRain;', 'uniform float uCell, uGain, uSink, uRain, uIce, uZ, uRefl; uniform sampler2D tRefl; uniform vec2 uRes;')
inter = rep(inter, 'gl_FragColor = vec4(mix(face, col, line) * kd * uGain, 1.0);',
    """if (uIce > 2.5) { // 시안 ?grid=neon — 검은 유광 면 + 민트빛 초록 선. 1m 선은 굵고 빛나며, 교차점에 점, 바닥에 빛이 비침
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
      gl_FragColor = vec4(mix(face, col, line) * kd * uGain, 1.0);""")

inter = rep(inter, 'vec3 d = (0.5 - abs(vL)) * vS;', 'if (uRefl > 0.5 && vW.y > uSink - 0.01) discard; /* 반사용 렌더: 바닥 아래였던 부분은 그리지 않음 */ vec3 d = (0.5 - abs(vL)) * vS;')

# ---- 11차 수정: 물체의 모습 전환을 시간 주기 대신 "벽·바닥·천장을 지날 때 / 다른 물체와 닿을 때"만 ----
inter = rep(inter, 'const c = tr * 0.35 + o.ph, idx = Math.floor(c) % 3, fr = c - Math.floor(c), nx = (idx + 1) % 3;', 'const idx = o.idx, nx = (idx + 1) % 3;')
inter = rep(inter, 'const p = ss(0.62, 1.0, fr) > 0 ? Math.min(1, (fr - 0.62) / 0.36) : 0;', 'const p = o.tp;')

# ---- 12차 수정: 공간이 뒤로 물러날 때 입구 쪽이 비지 않게 바닥·벽·천장을 z=16까지 늘림 ----
inter = rep(inter, 'const XW = 2.25, ZN = 4, ZF = -36;', 'const XW = 2.25, ZN = 16, ZF = -36;')
inter = rep(inter, 'for (let z = -0.125; z > ZF; z -= 0.25) for (let x = -XW + 0.125; x < XW; x += 0.25) stat.push(', 'for (let z = 11.875; z > ZF; z -= 0.25) for (let x = -XW + 0.125; x < XW; x += 0.25) stat.push(')

# ---- 13차 수정: 점프 착지 → 발밑 볼록한 자리가 오목하게. 오목한 곳은 더 어둡게 (aGlow 음수 = 어둡게) ----
inter = rep(inter, 'float g = vGlow * mix(1.0, 0.5, k);', 'float dk = max(0.0, -vGlow), g = max(0.0, vGlow) * mix(1.0, 0.5, k);')
inter = rep(inter, ' * kd * uGain, 1.0);', ' * kd * uGain * (1.0 - 0.9 * dk), 1.0);')
inter = rep(inter, 'gl_FragColor = vec4(mix(face, col, line) * kd * uGain * (1.0 - 0.9 * dk), 1.0);', 'gl_FragColor = vec4(min(max(mix(face, col, line) * kd * uGain * (1.0 - 0.9 * dk), vec3(0.0)), vec3(6.0)), 1.0);')

# ---- 14차 수정: 벽 터치 = 물결 대신, 터치한 블록 하나가 무작위로 튀어나오거나 들어감 + 켜졌다 돌아오는 빛 ----
inter = rep(inter, 'function wallOff(b, t, touches) {', """const hsh = (a, b, c) => { const h = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return h - Math.floor(h); };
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
function wallOffRipple(b, t, touches) {""")
inter = rep(inter, 'function wallGlow(b, t, touches) {\n  let g = 0;\n  for (const tc of touches) {\n    if (b.s !== tc.s) continue;\n    const tt = t - tc.t; if (tt <= 0) continue;', 'function wallGlowRipple(b, t, touches) {\n  let g = 0;\n  for (const tc of touches) {\n    if (b.s !== tc.s) continue;\n    const tt = t - tc.t; if (tt <= 0) continue;')

# ---- 15차 수정: 분해 직후의 초록(transition)도 네온 스타일로 통일 — 검은 면, 민트빛 선, 1m 굵은 선 + 0.25m 가는 선 ----
trans = rep(trans, 'const cyberMat = (rx = 4, ry = 4) => new THREE.MeshStandardMaterial({color: 0x020803',
    """function neonB(m) { // 월드 좌표 1m 굵은 선을 얹음 (인터랙션 장면의 neon 셰이더와 같은 간격·색)
  m.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vNW, vNN;\\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\\n  vNW = (modelMatrix * vec4(transformed, 1.0)).xyz; vNN = normalize(mat3(modelMatrix) * normal);');
    sh.fragmentShader = 'varying vec3 vNW, vNN;\\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 an = abs(vNN), wc = vNW - vec3(0.5, 0.0, 0.0); vec2 wu = an.x > 0.5 ? wc.yz : an.y > 0.5 ? wc.xz : wc.xy, mj = abs(fract(wu + 0.5) - 0.5);
    float dM = min(mj.x, mj.y), aM = fwidth(dM), kf = smoothstep(1.2, 18.0, length(vNW - cameraPosition)), wM = mix(0.006, 0.0014, kf), far = mix(1.0, 0.12, pow(kf, 0.8));
    totalEmissiveRadiance = totalEmissiveRadiance * far + vec3(0.12, 1.0, 0.42) * far * (2.4 * (1.0 - smoothstep(wM - aM, wM + aM, dM)) + 0.3 * exp(-dM / 0.014)); }`); };
  m.customProgramCacheKey = () => 'neonB'; return m; }
const cyberMat = (rx = 4, ry = 4) => neonB(new THREE.MeshStandardMaterial({color: 0x000302""")
trans = rep(trans, "emissive: 0x39ff14, emissiveIntensity: 0.6, emissiveMap: gridTex('#000000', '#ffffff', 7, rx, ry), side: THREE.DoubleSide});",
    "emissive: new THREE.Color(0.12, 1.0, 0.42), emissiveIntensity: 0.55, emissiveMap: gridTex('#000000', '#ffffff', 4, rx, ry), side: THREE.DoubleSide}));")
trans = rep(trans, 'cyberBlock = cyberMat(2, 2), cyberCorr = cyberMat(4, 4), cyberFurn', 'cyberBlock = cyberMat(1, 1), cyberCorr = cyberMat(2, 2), cyberFurn')
trans = rep(trans, 'const greyFine = greyMat(2, 2), cyberFine = cyberMat(2, 2);', 'const greyFine = greyMat(2, 2), cyberFine = cyberMat(1, 1);')
trans = rep(trans, 'vec3(0.04, 1.0, 0.012) * 0.6 * ggl', 'vec3(0.12, 1.0, 0.42) * 0.45 * ggl')
trans = rep(trans, 'new THREE.Color(0.22, 1.9, 0.12), toneMapped: false});', 'new THREE.Color(0.1, 0.8, 0.34), toneMapped: false});')

# ---- 16차 수정: 복도 양옆 구조물(기둥·모서리 경사)과 세로 조명 삭제. 천장 보와 천장 조명은 유지 ----
_rib = 'for (const s of [-1, 1]) { cb(s * 2.1, 1.25, z, 0.3, 2.5, 0.3); cb(s * 1.85, 2.62, z, 0.75, 0.3, 0.3, [0, 0, -s * Math.PI / 4]); }'
morph = rep(morph, _rib, '')
trans = rep(trans, _rib, '')
morph = rep(morph, 'for (const s of [-1, 1]) bar(new THREE.BoxGeometry(0.04, 2.0, 0.06), [s * 1.93, 1.2, z + 0.2]);', '')
trans = rep(trans, 'for (const s of [-1, 1]) bar(new THREE.BoxGeometry(0.04, 2.0, 0.06), [s * 1.93, 1.2, z + 0.2], [0.5, 2.6, 0.8]);', '')
inter = rep(inter, 'for (const s of [-1, 1]) { stat.push([[s * 2.1, 1.25, z], [0.3, 2.5, 0.3], 0]); stat.push([[s * 1.85, 2.62, z], [0.75, 0.3, 0.3], -s * Math.PI / 4]); }', '')
inter = rep(inter, 'for (let z = -1.5; z > ZF; z -= 3) for (const s of [-1, 1]) bar(new THREE.BoxGeometry(0.04, 2.0, 0.06), [s * 1.93, 1.2, z + 0.2], [0.5, 2.6, 0.8]);', '')

out = f'''// 자동 생성 파일: build_worlds.py 가 morph/transition/interaction.html 에서 만들어요. 직접 고치지 마세요.
import * as THREE from 'three';
import {{RoundedBoxGeometry}} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {{mergeGeometries}} from 'three/addons/utils/BufferGeometryUtils.js';

// 장면 1(일상) + 장면 2(회색 격자). 발 위치 uC에서 반경 uR 안은 장면 2
export function makeMorph() {{
const renderer = {{toneMappingExposure: 1}};
let S = 2, scene = new THREE.Scene();
{morph}
return {{scene1, scene2, uR, uC}};
}}

// 장면 2 → 터치 → 분해 → 초록 복도. update(t): t는 transition.html 타임라인(터치 1.5초)
export function makeTransition() {{
const renderer = {{toneMappingExposure: 1}}, bloom = {{}};
let RESET = false;
const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera();
{SIGN}
{trans}
scene.remove(hand);
sign.material.map = canvasTex(1024, g => {{ g.scale(2, 2); SIGNS[7].draw(g, false); }}); sign.material.color.setRGB(0.95, 0.95, 0.95); sign.material.toneMapped = true;
return {{scene, update, DUR, exposure: () => renderer.toneMappingExposure, setReset(v) {{ RESET = v; if (!v) glow.visible = true; }}}};
}}

// 초록 그리드 공간의 인터랙션 (바닥 지형, 벽 터치, 떠다니는 도형)
export function makeInteraction() {{
const W = 16, H = 9, MODE = 'objects';
let objK = 0;
{inter}
scene.remove(hand); handLight.intensity = 0;
// world: 공간 전체를 위(가라앉는 착시)나 앞뒤(걷는 착시)로 움직이기 위한 묶음
const world = new THREE.Group(), lf = new THREE.Vector2(), pf = new THREE.Vector2(0, 99); let wob = 0;
for (const c of scene.children.slice()) if (!c.isLight) world.add(c);
scene.add(world);
const M4 = dynMesh.instanceMatrix.array;
const setM = (i, x, y, z, sx, sy, sz) => {{ const o = i * 16; M4.fill(0, o, o + 16); M4[o] = sx; M4[o + 5] = sy; M4[o + 10] = sz; M4[o + 12] = x; M4[o + 13] = y; M4[o + 14] = z; M4[o + 15] = 1; }};
// 무너짐: 0.25m 덩어리마다 다른 지연 뒤에 중력으로 떨어짐
for (const b of floors) {{ b.cx = b.x; b.cz = b.z; const h = Math.sin(Math.floor(b.x / 0.5) * 127.1 + Math.floor(b.z / 0.5) * 311.7) * 43758.5453; b.dl = 0.02 + 0.3 * (h - Math.floor(h)); b.v = 0; b.wait = b.dl; }}
const objInit = () => objs.forEach((o, i) => {{ o.idx = i % 3; o.tp = 0; o.cool = 0; o.code = undefined; o.near = new Set(); o.rad = (o.maxD - 0.1) / 2 * o.size * 0.8; }});
objInit();
function reset() {{ objInit(); for (const b of floors) {{ b.h = 0; b.v = 0; b.wait = b.dl; b.fall = false; }} for (const b of walls) {{ b.off = 0; b.glow = 0; b.pit = 0; }} }}
// feet: Vector2(x, z), amp: 바닥 지형 세기 0~1, touches: [{{t, s, y, z}}]
function step(dt, feet, amp, t, touches, zoff = 0, inv = 0) {{ // inv: 0 = 발밑이 볼록(주변이 꺼짐), 1 = 발밑이 오목
  feet = lf.set(feet.x, feet.y - zoff); // 공간이 흐른 만큼 보정한 발 위치
  // 걷는 동안에만 구덩이가 울렁임 (서 있으면 잦아듦). 발에서 바깥으로 퍼지는 물결
  const sp = dt > 0 ? Math.hypot(feet.x - pf.x, feet.y - pf.y) / dt : 0; pf.copy(feet); wob += (Math.min(1, sp / 0.5) - wob) * Math.min(1, dt * (sp > 0.05 ? 4 : 1.6));
  for (const b of floors) {{
    const r = Math.hypot(b.x - feet.x, b.z - feet.y), bowl = 0; // 착지 뒤엔 구덩이를 메우고, 공간 전체가 올라와(sink) 내가 오목한 자리에 서 있게 됨
    const t0 = Math.round(terrain(b.cx, b.cz, feet, amp) / 0.25) * 0.25, tg = inv > 0 ? Math.round((t0 + (bowl - t0) * inv) / 0.25) * 0.25 : t0;
    b.w = 0.16 * wob * amp * (1 - inv) * Math.sin(2 * Math.PI * (r / 1.5 - t * 0.75)) * ss(0.5, 1.3, r) * Math.exp(-r / 3.5); // 물결: 발에서 퍼지는 부드러운 동심원 파도 (계단 없이)
    b.glow = 0.5 * amp * (1 - ss(0.3, 1.0, r)) * (1 - inv) - 0.7 * inv * (1 - ss(0.4, 0.9, r)) + 0.3 * inv * amp * Math.exp(-(((r - 1.8) / 0.4) ** 2)); // 볼록할 땐 켜짐. 오목할 땐 깊을수록 어둡고, 가장자리 바닥은 밝은 테
    if (tg < b.h - 0.01) {{ // 내려갈 때: 잠깐 버티다가 가속하며 무너짐
      if (b.wait > 0) b.wait -= dt;
      else {{ b.fall = true; b.v -= 7 * dt; b.h += b.v * dt; if (b.h <= tg) {{ b.h = tg; b.v = 0; b.fall = false; }} }}
    }} else {{ b.v = 0; b.wait = b.dl; b.fall = false; b.h += (tg - b.h) * Math.min(1, dt * (1.5 + 12 * b.dl)); }} // 다시 맞춰질 때는 덩어리마다 다른 속도로
  }}
  for (const b of walls) {{
    b.off = wallOff(b, t, touches); b.glow = wallGlow(b, t, touches);
    // 발밑 구덩이가 옆벽으로도 이어짐: 사람 가까운 벽이 계단식으로 물러남 (위로 갈수록 약하게)
    const r = Math.hypot(b.s * 2.25 - feet.x, b.z - feet.y);
    const tg = (1 - inv) * amp * 0.35 * ss(0.8, 1.7, r) * (1 - ss(2.6, 3.8, r)) * (1 - ss(0.1, 1.2, b.y));
    b.pit += (tg - b.pit) * Math.min(1, dt * 3.5);
  }}
  // 물체 모습 전환: 벽(x=±2.25)·바닥(y=0)·천장(y=3)을 지나거나 다른 물체와 닿는 순간에만 시작 (1초 동안 칸 단위로)
  updateObjs(t);
  for (const o of objs) {{
    const p = o.g.position, code = (Math.abs(p.x) > 2.25 ? 1 : 0) + (p.y < 0 ? 2 : 0) + (p.y > 3 ? 4 : 0);
    let hit = o.code !== undefined && code !== o.code; o.code = code;
    for (const q of objs) if (q !== o) {{ if (p.distanceTo(q.g.position) < o.rad + q.rad) {{ if (!o.near.has(q)) hit = true; o.near.add(q); }} else o.near.delete(q); }}
    if (o.tp > 0) {{ o.tp += dt; if (o.tp >= 1) {{ o.idx = (o.idx + 1) % 3; o.tp = 0; }} }}
    else if (hit && o.cool <= 0 && objK > 0.5) {{ o.tp = 0.001; o.cool = 2.5; }}
    o.cool -= dt;
  }}
}}
// sink: 공간 전체가 그만큼 올라오고 발밑만 제자리에 남음 = 내가 아래로 내려가는 착시. zoff: 공간이 앞뒤로 흐름
function draw(eye, t, k, feet, sink = 0, zoff = 0) {{
  objK = k; uEye.value.copy(eye); cam.position.copy(eye); uFeet.value.copy(feet);
  world.position.set(0, sink, zoff); uSink.value = sink; uZ.value = zoff; const fx = feet.x, fz = feet.y - zoff; proxy.position.set(fx, 0, fz);
  dyn.forEach((b, i) => {{
    if (b.kind === 'floor') {{ const rr = Math.hypot(b.x - fx, b.z - fz); // 오목한 자리: 볼록한 구덩이처럼 0.125m 단 + 동심원 고리 + 칸마다 조금씩 다른 높이
      const sk = sink > 0.001 ? Math.round(sink * ((1 - ss(0.6, 1.9, rr)) - 0.28 * Math.cos(2 * Math.PI * (rr - 1.9) / 0.75) * ss(1.1, 1.9, rr) * Math.exp(-Math.max(0, rr - 1.9) * 0.5) * (1 - ss(3, 4.2, rr)) + 0.3 * (b.dl - 0.17) * ss(0.7, 1.3, rr)) / 0.125) * 0.125 : 0;
      const top = (b.fall ? b.h : Math.round(b.h / 0.125) * 0.125) + (b.w || 0) - Math.min(sk, sink), bot = -3.6; setM(i, b.x, (top + bot) / 2, b.z, FC, top - bot, FC); }}
    else setM(i, b.s * 2.75 - b.s * (b.off - Math.round(b.pit / 0.125) * 0.125), b.y, b.z, 1, 0.25, 0.25);
    glowA.array[i] = b.glow || 0;
  }});
  glowA.needsUpdate = true; dynMesh.instanceMatrix.needsUpdate = true;
  for (const b of bars) {{ const k2 = uGain.value * (1 - 0.88 * ss(2, 22, b.m.position.distanceTo(eye))); b.m.material.color.setRGB(b.base[0] * k2, b.base[1] * k2, b.base[2] * k2);
    if (uIce.value === 1 || uIce.value === 2) b.m.material.color.setRGB(1.2 * k2, 1.5 * k2, 2.1 * k2);
    if (uRain.value) {{ const d = b.m.position.distanceTo(eye); b.m.material.color.setHSL(((0.45 - d * 0.05) % 1 + 1) % 1, 0.9, 0.55).multiplyScalar(2.4 * uGain.value * (1 - 0.6 * ss(2, 22, d))); }} }}
  updateObjs(t);
}}
// 그리기. ?grid=neon 이면 먼저 공간을 바닥 높이에서 위아래로 뒤집어 그려 바닥 반사에 씀
const reflRT = new THREE.WebGLRenderTarget(1280, 1024, {{type: THREE.HalfFloatType}}), blackT = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blackT.needsUpdate = true;
tRefl.value = blackT;
// 바닥에 비칠 관람객 대역: 반사용 렌더에서만 보임 (실제 설치에서는 깊이 카메라의 실루엣)
const proxy = new THREE.Group(); proxy.visible = false; world.add(proxy);
{{ const pm = c => new THREE.MeshBasicMaterial({{color: new THREE.Color(...c)}}), pa = (g, m, y) => {{ const o = new THREE.Mesh(g, m); o.position.y = y; proxy.add(o); }};
  pa(new THREE.CapsuleGeometry(0.13, 0.6, 4, 12), pm([0.12, 0.14, 0.18]), 0.45); pa(new THREE.CapsuleGeometry(0.17, 0.42, 4, 12), pm([0.5, 0.56, 0.52]), 1.15); pa(new THREE.SphereGeometry(0.11, 12, 8), pm([0.42, 0.33, 0.28]), 1.58); }}
// 화살표 버튼: 벽에서 튀어나온 블록. 깜빡이며 나타나고, 누르고 있으면 공간이 흐름. 공간(world)과 따로라 벽에 그대로 붙어 있음
const btnG = [1, -1].map(sd => {{
  const g = new THREE.Group(); g.position.set(sd * 2.45, sd > 0 ? 1.35 : 1.5, sd > 0 ? 1.7 : 2.3); g.visible = false; scene.add(g);
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  x.strokeStyle = '#fff'; x.lineWidth = 14; x.lineJoin = x.lineCap = 'round'; x.strokeRect(22, 22, 212, 212);
  for (const o of [-28, 28]) {{ x.beginPath(); x.moveTo(150 + o, 70); x.lineTo(92 + o, 128); x.lineTo(150 + o, 186); x.stroke(); }} // « : 양쪽 벽 모두 복도 쪽(왼쪽 벽은 입구 쪽)을 가리킴
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  g.add(new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial({{color: 0x010a05}})));
  const face = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.46), new THREE.MeshBasicMaterial({{map: t, transparent: true, toneMapped: false}}));
  face.position.x = -sd * 0.252; face.rotation.y = -sd * Math.PI / 2; g.add(face);
  return {{g, face, sd}};
}});
// list: [{{k: 나타난 정도 0~1, held: 누르는 중}}] — [오른쪽 벽(앞으로), 왼쪽 벽(뒤로)]
function setBtns(list, t) {{ btnG.forEach((b, i) => {{ const s = list[i]; b.g.visible = !!s && s.k > 0.01; if (!b.g.visible) return;
  const bl = s.held ? 1.7 : 0.6 + 0.4 * Math.sin(t * 7); b.face.material.color.setRGB(0.3 * bl, 2.2 * bl, 0.9 * bl);
  b.g.scale.setScalar(s.k); b.g.position.x = b.sd * (2.45 + (s.held ? 0.025 : 0)); }}); }} // 눌려도 벽 면(2.25)보다는 앞에 있어야 보임
function renderTo(renderer, cam, rt) {{
  if (uIce.value === 3) {{
    const bv = btnG.map(b => b.g.visible); btnG.forEach(b => b.g.visible = false);
    world.scale.y = -1; uRefl.value = 1; tRefl.value = blackT; proxy.visible = true;
    renderer.setRenderTarget(reflRT); renderer.render(scene, cam);
    world.scale.y = 1; uRefl.value = 0; proxy.visible = false; btnG.forEach((b, i) => b.g.visible = bv[i]); tRefl.value = reflRT.texture; uRes.value.set(rt.width, rt.height);
  }}
  renderer.setRenderTarget(rt); renderer.render(scene, cam);
}}
return {{scene, reset, step, draw, uGain, renderTo, setBtns, objs}};
}}
'''
open(os.path.join(here, 'worlds.js'), 'w', encoding='utf8').write(out)
print('worlds.js', len(out))
