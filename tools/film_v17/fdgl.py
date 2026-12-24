"""Flat Depth fd_frag.glsl(v17)을 TD 없이 OpenGL로 렌더 (TD와 같은 상태값: '방' 장면).
   python fdgl.py test                 한 장 시험 + 시간
   python fdgl.py eyes.txt outdir      eyes.txt 줄마다 "n slot x y z" -> outdir/n_slot_face.jpg (face 0 front,1 left,2 right,3 floor)
"""
import sys, os, time, re
import numpy as np
import moderngl
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = open(os.path.join(HERE, 'film', 'fd_frag.glsl'), encoding='utf-8').read()
SRC = SRC.replace('sTD2DInputs[0]', 'sIn0').replace('sTD2DInputs[1]', 'sIn1').replace('uTDOutputInfo.res', 'uRes')
HEAD = """#version 430
uniform sampler2D sIn0, sIn1;
uniform vec4 uRes;
in vec3 vUV;
#define TDOutputSwizzle(c) (c)
"""
VS = """#version 430
in vec2 in_pos; out vec3 vUV;
void main(){ vUV = vec3(in_pos * 0.5 + 0.5, 0.0); gl_Position = vec4(in_pos, 0.0, 1.0); }"""
RES = {0: (1996, 1408), 1: (2048, 1408), 2: (2048, 1408), 3: (1996, 2048)}
SCALE = float(os.environ.get('FDSCALE', '0.8'))

ctx = moderngl.create_standalone_context(require=430)
prog = ctx.program(vertex_shader=VS, fragment_shader=HEAD + SRC)
vbo = ctx.buffer(np.array([-1, -1, 1, -1, -1, 1, 1, 1], 'f4').tobytes())
vao = ctx.vertex_array(prog, [(vbo, '2f', 'in_pos')])

def setu(name, v):
    if name in prog: prog[name].value = v

# 입력 0: TOUCH ME! (TD Text TOP 자리), 입력 1: 빛 굽기
img = Image.new('L', (800, 132), 0); d = ImageDraw.Draw(img)
try: font = ImageFont.truetype('C:/Windows/Fonts/arialbi.ttf', 100)
except OSError: font = ImageFont.load_default()
d.text((400, 70), 'TOUCH ME!', fill=255, font=font, anchor='mm')
tex0 = ctx.texture(img.size, 1, img.transpose(Image.FLIP_TOP_BOTTOM).tobytes()); tex0.filter = (moderngl.LINEAR, moderngl.LINEAR)
dummy = ctx.texture((1, 1), 4, bytes([255, 255, 255, 255]))
tex0.use(0); setu('sIn0', 0)

def state(T, eye):
    S = [0.0] * 32
    S[0] = T; S[2] = -4.5; S[3] = -40.0; S[8] = 1.0
    S[10], S[11] = eye[0], eye[2]
    S[12], S[13], S[14] = 0.0, 1.24, 0.0
    S[17] = 1.0
    S[18], S[19], S[20] = eye
    S[24], S[25], S[26] = 0.0, 1.4, 0.0
    S[28], S[29] = 1.2, 2.0
    return S

FBOS = {}
def draw(face, w, h, S):
    fbo = FBOS.get((w, h)) or FBOS.setdefault((w, h), ctx.simple_framebuffer((w, h), components=4))  # 크기별로 하나만 만들어 재사용
    fbo.use(); setu('uFaceV', (float(face), 0.0, 0.0, 0.0)); setu('uRes', (1 / w, 1 / h, w, h))
    setu('uS', S); setu('uV', [0.0] * 48); setu('uTouch', [(0.0, 0.0, 0.0, 0.0)] * 8)
    strips = 4 if w * h > 600000 else 1   # 한 번에 너무 오래 그리면 드라이버가 리셋함
    for i in range(strips):
        y0 = h * i // strips; y1 = h * (i + 1) // strips
        ctx.scissor = (0, y0, w, y1 - y0); vao.render(moderngl.TRIANGLE_STRIP); ctx.finish()
    ctx.scissor = None
    return fbo

bfbo = draw(7, 1024, 1024, [0.0] * 32)
bake = ctx.texture((1024, 1024), 4, bfbo.read(components=4)); bake.filter = (moderngl.LINEAR, moderngl.LINEAR)
bake.use(1); setu('sIn1', 1)

def face_img(face, T, eye):
    w, h = RES[face]; w = int(w * SCALE); h = int(h * SCALE)
    fbo = draw(face, w, h, state(T, eye))
    im = Image.frombytes('RGBA', (w, h), fbo.read(components=4)).convert('RGB').transpose(Image.FLIP_TOP_BOTTOM)
    return im

if __name__ == '__main__':
    print(ctx.info['GL_RENDERER'], flush=True)
    if sys.argv[1] == 'test':
        eye = (0.4, 1.55, 2.6)
        for f in range(4):
            t0 = time.time(); im = face_img(f, 1.0, eye); print('face', f, im.size, round(time.time() - t0, 2), 's', flush=True)
            im.save(os.path.join(HERE, '_chk', f'gltest_face{f}.jpg'), quality=92)
    else:
        out = sys.argv[2]; os.makedirs(out, exist_ok=True)
        lines = [l.split() for l in open(sys.argv[1]) if l.strip()]
        t0 = time.time()
        for k, (n, slot, x, y, z) in enumerate(lines):
            n, slot = int(n), int(slot); eye = (float(x), float(y), float(z))
            for f in range(4):
                p = os.path.join(out, f'{n}_{slot}_{f}.jpg')
                if not os.path.exists(p): face_img(f, n / 30.0, eye).save(p, quality=93)
            if k % 20 == 0: print(k, '/', len(lines), round(time.time() - t0), 's', flush=True)
        print('done', round(time.time() - t0), 's')
