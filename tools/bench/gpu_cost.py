"""bench3.py label S [extra]  - GPU cost of the 4 surfaces at full resolution, in ms.
Renders at 2x and 3x resolution (4x, 9x pixels) with frame pacing off so every frame cooks, then fits
ms_per_frame = fixed + k * per_unit and reports per_unit (= cost at Rscale 1)."""
import asyncio, sys, time
from td_mcp.td_client import TDClient
async def fps_at(c, rs):
    await c.request('exec', {'code': "op('/project1/FLATDEPTH').par.Rscale=%s" % rs, 'exec_mode': 'exec'})
    time.sleep(1.0)
    v = []
    for k in range(3):
        r0 = await c.request('exec', {'code': "__result__=absTime.frame", 'exec_mode': 'exec'}); t0 = time.perf_counter()
        time.sleep(1.2)
        r1 = await c.request('exec', {'code': "__result__=absTime.frame", 'exec_mode': 'exec'}); t1 = time.perf_counter()
        v.append((r1['result'] - r0['result']) / (t1 - t0))
    return sorted(v)[1]
async def main():
    c = TDClient(); c.timeout = 60
    label, S = sys.argv[1], sys.argv[2]
    extra = sys.argv[3] if len(sys.argv) > 3 else ''
    code = ("fd=op('/project1/FLATDEPTH')\nfd.par.Input='manual'\nfd.par.Showtime=%s\nfd.par.Eyex=0.2\nfd.par.Eyey=1.6\nfd.par.Eyez=2.4\n"
            "fd.op('keepalive').par.active=True\nproject.realTime=False\nproject.cookRate=1000\n%s\n") % (S, extra)
    await c.request('exec', {'code': code, 'exec_mode': 'exec'})
    A = float(sys.argv[4]) if len(sys.argv) > 4 else 3.0
    B = A + 1.0
    f2 = await fps_at(c, A)
    f3 = await fps_at(c, B)
    await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Rscale=1\nproject.realTime=True\nproject.cookRate=60\nfd.op('keepalive').par.active=False\n", 'exec_mode': 'exec'})
    m2, m3 = 1000.0 / f2, 1000.0 / f3
    unit = (m3 - m2) / (B * B - A * A)
    print('%-30s  lo: %5.1f fps  hi: %5.1f fps   ->  4 surfaces at full res = %5.2f ms   (fixed %4.1f ms)' % (label, f2, f3, unit, m2 - A * A * unit), flush=True)
asyncio.run(main())
