"""cost_counts.py <label> [shader.glsl]
Steady cost proxy that does not depend on what else the machine is doing: renders the 4 surfaces in heat-map mode
(R = trace steps, G = furniture SDF evaluations incl. shadow/AO, B = floater evaluations, each /60 per pixel) and
prints the per-pixel averages for a fixed set of moments. Optional shader file is loaded first and the project's
src/fd_frag.glsl is put back afterwards. Needs Python 3.12 with PIL + numpy for the averages (set FD_PYTHON if it is installed elsewhere)."""
import asyncio, sys, time, os, subprocess
from td_mcp.td_client import TDClient

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, '..', '..', 'src', 'fd_frag.glsl')
PY = os.environ.get('FD_PYTHON') or os.path.join(os.environ['LOCALAPPDATA'], 'Programs', 'Python', 'Python312', 'python.exe')
SH = [('room', 0, (0.2, 1.6, 2.4)), ('room_near_bed', 0, (-0.6, 1.5, 1.8)), ('lift', 1.6, (0.2, 1.6, 2.4)), ('interact', 24, (0.2, 1.6, 2.4))]
MEAN = ("import sys, numpy as np\nfrom PIL import Image\n"
        "a = [np.asarray(Image.open(f).convert('RGB'), dtype=np.float64) / 255. * 60. for f in sys.argv[1:]]\n"
        "w = [x.shape[0] * x.shape[1] for x in a]\n"
        "m = sum(x.reshape(-1, 3).sum(0) for x in a) / sum(w)\n"
        "print('%.2f %.2f %.2f' % tuple(m))\n")


async def main():
    label = sys.argv[1]
    c = TDClient(); c.timeout = 60
    if len(sys.argv) > 2:
        await c.request('node/content/set', {'path': '/project1/FLATDEPTH/fd_frag', 'text': open(sys.argv[2], encoding='utf-8').read()})
    await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Input='manual'\nfd.par.Post=0\nfor n in ('front','left','right','floor'): fd.op(n).par.vec0valuey=1\n", 'exec_mode': 'exec'})
    tmp = os.path.join(os.environ.get('TEMP', '.'), 'fd_cost')
    os.makedirs(tmp, exist_ok=True)
    for n, S, e in SH:
        await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Showtime=%s\nfd.par.Eyex=%s\nfd.par.Eyey=%s\nfd.par.Eyez=%s\nst=fd.fetch('st')\nst['slots']=[[0.0,-100.0,100.0,-1000.0] for i in range(8)]\nst['dirty']=True\nst['eye']=[%s,%s,%s]\n" % (S, e[0], e[1], e[2], e[0], e[1], e[2]), 'exec_mode': 'exec'})
        time.sleep(1.5)
        files = []
        for top in ('walls_strip', 'floor_out'):
            f = os.path.join(tmp, '%s_%s.png' % (n, top))
            await c.request('screenshot', {'path': '/project1/FLATDEPTH/' + top, 'format': 'png', 'save_path': f, 'include_data': False})
            files.append(f)
        out = subprocess.run([PY, '-c', MEAN] + files, capture_output=True, text=True).stdout.strip()
        print('%-14s %-16s steps/furn/float per px: %s' % (label, n, out), flush=True)
    await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Post=1\nfor n in ('front','left','right','floor'): fd.op(n).par.vec0valuey=0\n", 'exec_mode': 'exec'})
    if len(sys.argv) > 2:
        await c.request('node/content/set', {'path': '/project1/FLATDEPTH/fd_frag', 'text': open(SRC, encoding='utf-8').read()})


asyncio.run(main())
