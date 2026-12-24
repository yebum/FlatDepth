import asyncio, time, socket, struct, sys
from td_mcp.td_client import TDClient
def pad(b): return b + b'\x00'*(4-len(b)%4)
def msg(a,*v): return pad(a.encode())+pad((','+'f'*len(v)).encode())+b''.join(struct.pack('>f',x) for x in v)
async def main():
    c = TDClient(); c.timeout = 30
    await c.request('exec', {'code': "fd=op('/project1/FLATDEPTH'); fd.par.Input='osc'; fd.par.Showtime=-1", 'exec_mode': 'exec'})
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    out = []
    for i in range(15):
        s.sendto(msg('/fd/head', 0.1 * (i % 3), 1.6, 2.0), ('127.0.0.1', 7400)); time.sleep(0.15)
        r = await c.request('exec', {'code': "__result__=op('/project1/FLATDEPTH').fetch('st').get('osc_uselag',-9)", 'exec_mode': 'exec'})
        out.append(r['result'])
    print(sys.argv[1], out)
asyncio.run(main())
