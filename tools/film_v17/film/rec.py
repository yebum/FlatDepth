# film.html 을 GPU 헤드리스 Chrome 으로 렌더해요.
#   영상:  python film/rec.py "film.html?v=1" out.mp4
#   스틸:  python film/rec.py "film.html?v=1&frames=3,10.5,22" --stills 이름   → _chk/이름_0.jpg ...
# 인터넷 필요(three.js·글꼴 CDN), ffmpeg 필요
import http.server, os, shutil, subprocess, sys, tempfile, threading

here = os.path.dirname(os.path.abspath(__file__))
root = os.path.dirname(here)
page = sys.argv[1]
stills = sys.argv[3] if len(sys.argv) > 3 and sys.argv[2] == '--stills' else None
out = None if stills else os.path.join(root, sys.argv[2])
# Chrome 경로: 환경변수 CHROME 으로 바꿀 수 있어요 (macOS 예: /Applications/Google Chrome.app/Contents/MacOS/Google Chrome)
CHROME = os.environ.get('CHROME') or r'C:\Program Files\Google\Chrome\Application\chrome.exe'
PORT = 8767 if stills else 8766
os.makedirs(os.path.join(root, '_chk'), exist_ok=True)

class H(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=root, **k)
    def log_message(self, *a): pass
    def do_POST(self):
        data = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        if self.path.startswith('/frame'):
            i = int(self.path.split('i=')[1])
            if stills: open(os.path.join(root, '_chk', f'{stills}_{i}.jpg'), 'wb').write(data)
            else:
                enc.stdin.write(data)
                if i % 150 == 0: print('frame', i, flush=True)
        elif self.path.startswith('/file'):
            d = os.path.join(root, '_chk', 'export'); os.makedirs(d, exist_ok=True)
            open(os.path.join(d, os.path.basename(self.path.split('name=')[1])), 'wb').write(data)
        elif self.path == '/log': print('PAGE:', data.decode('utf8', 'replace'), flush=True)
        self.send_response(200); self.end_headers()
        if self.path == '/done': threading.Thread(target=srv.shutdown).start()

if not stills:
    # ffmpeg: 환경변수 FFMPEG, PATH, imageio-ffmpeg 패키지 순으로 찾아요
    ffmpeg = os.environ.get('FFMPEG') or shutil.which('ffmpeg')
    if not ffmpeg:
        import imageio_ffmpeg
        ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    enc = subprocess.Popen([ffmpeg, '-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', '30', '-i', '-',
        '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '20', '-preset', 'slow', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), H)
profile = os.environ.get('PROFILE') or tempfile.mkdtemp(prefix='chrome_')
chrome = subprocess.Popen([CHROME, '--headless=new', *([f"--use-angle={os.environ.get('ANGLE', 'd3d11')}"] if os.name == 'nt' else []), '--enable-gpu', '--ignore-gpu-blocklist',
    '--window-size=1920,1080', '--hide-scrollbars', f'--user-data-dir={profile}',
    f'http://127.0.0.1:{PORT}/film/{page}' + ('&' if '?' in page else '?') + 'record'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    srv.serve_forever()
finally:
    chrome.kill()
    if not os.environ.get('PROFILE'): shutil.rmtree(profile, ignore_errors=True)
if not stills:
    enc.stdin.close()
    if enc.wait(): sys.exit('ffmpeg failed')
    print('saved', out)
