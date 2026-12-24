import asyncio, sys, time
from td_mcp.td_client import TDClient
OUT = sys.argv[1]
SH = [('room', 0, ''), ('ripple', 2.0, 'fd.par.Touchfront.pulse()'), ('breakup', 6.3, ''), ('interact_touch', 24, 'fd.par.Touchleft.pulse(); fd.par.Touchright.pulse()')]
async def main():
    c = TDClient(); c.timeout = 60
    await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Input='manual'\nfd.par.Post=0\nfor n in ('front','left','right','floor'): fd.op(n).par.vec0valuey=1\n", 'exec_mode': 'exec'})
    for n, S, ex in SH:
        await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Showtime=%s\nfd.par.Eyex=0.2\nfd.par.Eyey=1.6\nfd.par.Eyez=2.4\nst=fd.fetch('st')\nst['slots']=[[0.0,-100.0,100.0,-1000.0] for i in range(8)]\nst['dirty']=True\n%s\n" % (S, ex), 'exec_mode': 'exec'})
        time.sleep(1.4)
        for top in ('walls_strip', 'floor_out'):
            await c.request('screenshot', {'path': '/project1/FLATDEPTH/' + top, 'quality': 0.9, 'save_path': OUT + '/' + n + '_' + top + '.jpg', 'include_data': False})
    await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH')\nfd.par.Post=1\nfor n in ('front','left','right','floor'): fd.op(n).par.vec0valuey=0\n", 'exec_mode': 'exec'})
asyncio.run(main())
