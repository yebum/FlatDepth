"""tx.py exec <file.py>            run python file inside TD (restricted exec), print __result__
   tx.py text <op path> <file>     set DAT text from file
   tx.py par  <op path> name=value ...   set params
   tx.py shot <op path> <out.jpg>  screenshot a TOP
"""
import asyncio, sys, json
from td_mcp.td_client import TDClient


async def main():
    c = TDClient()
    c.timeout = 180
    cmd = sys.argv[1]
    if cmd == 'exec':
        code = open(sys.argv[2], encoding='utf-8').read()
        r = await c.request('exec', {'code': code, 'exec_mode': 'exec'})
    elif cmd == 'text':
        r = await c.request('node/content/set', {'path': sys.argv[2], 'text': open(sys.argv[3], encoding='utf-8').read()})
    elif cmd == 'par':
        params = {}
        for kv in sys.argv[3:]:
            k, v = kv.split('=', 1)
            params[k] = v
        r = await c.request('node/params/set', {'path': sys.argv[2], 'params': params})
    elif cmd == 'shot':
        r = await c.request('screenshot', {'path': sys.argv[2], 'quality': 0.9, 'save_path': sys.argv[3], 'include_data': False})
    else:
        r = await c.request(cmd, json.loads(sys.argv[2]) if len(sys.argv) > 2 else {})
    s = json.dumps(r, ensure_ascii=False, default=str)
    sys.stdout.buffer.write(s[:6000].encode('utf-8'))


asyncio.run(main())
