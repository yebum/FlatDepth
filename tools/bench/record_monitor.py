"""record_monitor.py [start_s] [end_s] [out.mp4]
Records the operator monitor (1920x1080, H.264) while the virtual visitor walks its scripted loop.
Frame pacing is turned off during the take, so every frame is rendered and the video plays at the right speed
even if the machine can't keep 60 fps live. Default: demo time 8 s -> 70 s (entry touch, all stages, exit)."""
import asyncio, os, sys, time
from td_mcp.td_client import TDClient

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')).replace('\\', '/') + '/'
FD = "fd=op('/project1/FLATDEPTH')\n"


async def ex(c, code):
    return await c.request('exec', {'code': FD + code, 'exec_mode': 'exec'})


async def main():
    t0 = float(sys.argv[1]) if len(sys.argv) > 1 else 8.0
    t1 = float(sys.argv[2]) if len(sys.argv) > 2 else 70.0
    out = sys.argv[3] if len(sys.argv) > 3 else ROOT + 'captures/모니터_전체흐름_1분.mp4'
    c = TDClient(); c.timeout = 60
    # reset the show, put the scripted visitor at t0, then let it settle a moment
    await ex(c, "fd.par.Input='sim'\nfd.par.Visitor='auto'\nfd.par.Rscale=1\nfd.par.Testpattern=False\n"
                "st=fd.fetch('st')\nst['keys']={}\nst['ev'].append(('scene', 0.0))\nst['dt']=%s\n"
                "fd.op('keepalive').par.active=True\nproject.realTime=False\nproject.cookRate=60\n"
                "r=fd.op('rec')\nr.par.record=False\nr.par.type='movie'\nr.par.videocodec='h264'\nr.par.moviecontainer='mp4'\n"
                "r.par.fps=60\nr.par.avgbitrate=20000\nr.par.peakbitrate=30000\nr.par.qualitymode='high'\n"
                % (t0 - 1.0))
    # the bridge's exec refuses file parameters, so the output path goes through the params endpoint
    await c.request('node/params/set', {'path': '/project1/FLATDEPTH/rec', 'params': {'file': out}})
    time.sleep(1.5)
    await ex(c, "st=fd.fetch('st')\nst['dt']=%s\nfd.op('rec').par.record=True\n" % t0)
    print('recording from demo time %.1f s' % t0, flush=True)
    while True:
        time.sleep(1.0)
        r = await ex(c, "__result__=fd.fetch('st')['dt']")
        T = r['result']
        if T >= t1 or T < t0 - 1.0:
            break
    await ex(c, "fd.op('rec').par.record=False\nproject.realTime=True\nproject.cookRate=60\nfd.op('keepalive').par.active=False\n")
    print('stopped at demo time %.1f s -> %s' % (T, out), flush=True)


asyncio.run(main())
