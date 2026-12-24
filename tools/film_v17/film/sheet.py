# _chk/이름_*.jpg 를 3열 시트로 묶어요: python film/sheet.py 이름 [열]
import sys, glob, os, re
from PIL import Image
root = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), '_chk')
name = sys.argv[1]; cols = int(sys.argv[2]) if len(sys.argv) > 2 else 3
fs = sorted(glob.glob(os.path.join(root, name + '_*.jpg')), key=lambda f: int(re.findall(r'_(\d+)\.jpg$', f)[0]))
fs = [f for f in fs if 'sheet' not in f]
per = cols * 2
for k in range(0, len(fs), per):
    part = fs[k:k + per]; w, h = 1920 // cols, 1080 // cols
    im = Image.new('RGB', (w * cols, h * ((len(part) + cols - 1) // cols)))
    for j, f in enumerate(part): im.paste(Image.open(f).resize((w, h)), ((j % cols) * w, (j // cols) * h))
    im.save(os.path.join(root, f'{name}_sheet{k // per}.jpg'), quality=88)
print(len(fs))
