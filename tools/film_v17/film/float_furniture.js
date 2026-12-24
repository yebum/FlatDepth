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
