// Flat Depth TD 비주얼(fd_frag.glsl, v17)을 투사 그림으로 씀.
// 그림은 fdgl.py가 TD와 같은 셰이더·상태값으로 미리 렌더한 것: 폴더/n_slot_face.jpg
//   n = 프레임 번호(초 × 30), slot 0 = 추적된 눈, slot 1 = 비교용 고정 시점, face 0 정면 · 1 왼쪽 · 2 오른쪽 · 3 바닥
// 면 순서가 venue.SURF(front, left, right, floor)와 같고 좌표도 같음(정면 z=0, 좌우 x=±1.95, 깊이 4, 높이 2.75).
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

export function makeFDTex(renderer, dir, gain = 1) {
  const loader = new THREE.TextureLoader();
  const mat = new THREE.ShaderMaterial({uniforms: {t: {value: null}, g: {value: gain}}, depthTest: false, depthWrite: false,
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: `uniform sampler2D t; uniform float g; varying vec2 vUv; void main() { gl_FragColor = vec4(texture2D(t, vUv).rgb * g, 1.0); }`});
  const quad = new FullScreenQuad(mat);
  let tex = {}, calls = 0;
  // 로컬 서버가 가끔 요청을 놓침: 몇 번 다시 받음
  const loadRetry = async (url, n = 6) => { for (let i = 0; ; i++) { try { return await loader.loadAsync(url + (i ? `?r=${i}` : '')); } catch (e) { if (i >= n) throw new Error('load ' + url); await new Promise(r => setTimeout(r, 200 * (i + 1))); } } };
  const fd = {
    async load(n, compare) {
      for (const k in tex) tex[k].dispose();
      tex = {}; calls = 0;
      const jobs = [];
      for (const s of compare ? [0, 1] : [0]) for (let f = 0; f < 4; f++)
        jobs.push(loadRetry(`${dir}/${n}_${s}_${f}.jpg`).then(t => { t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; tex[`${s}_${f}`] = t; }));
      await Promise.all(jobs);
    },
    // venue.project(slot, eye, draw)용: 한 프레임 안에서 slot 0의 면 4개, 다음 slot 1의 면 4개 순서로 불림
    draw() {
      return (cam, rt) => {
        const i = calls++, key = `${i >> 2}_${i & 3}`;
        mat.uniforms.t.value = tex[key] || null;
        renderer.setRenderTarget(rt); quad.render(renderer);
      };
    }};
  return fd;
}
