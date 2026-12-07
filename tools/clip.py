# Из видео Flow: вырезать кусок кадров, убрать светлый фон, собрать петлю туда-обратно в анимированный WebP.
# python clip.py video.mp4 start end out.webp [mirror] [loop] [cut=a-b] [hold=N] [light=N] [gray=N]
import sys, subprocess, os, glob, shutil
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

src, a, b, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), sys.argv[4]
extra = sys.argv[5:]
mirror = 'mirror' in extra
LIGHT = next((int(x[6:]) for x in extra if x.startswith('light=')), 150)
GRAY = next((int(x[5:]) for x in extra if x.startswith('gray=')), 20)
hold = next((int(x[5:]) for x in extra if x.startswith('hold=')), 6)
loop = 'loop' in extra  # движение уже замкнуто (конец = начало): крутим по кругу, без «туда-обратно»
skip = [tuple(map(int, x[4:].split('-'))) for x in extra if x.startswith('cut=')]  # выкинуть кадры a-b
tmp = os.path.join(os.path.dirname(out) or '.', '_frames_' + os.path.basename(out))
shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp)
subprocess.run(['ffmpeg', '-v', 'error', '-i', src, '-start_number', '0', os.path.join(tmp, '%03d.png')], check=True)
files = [f for i, f in enumerate(sorted(glob.glob(os.path.join(tmp, '*.png')))) if a <= i <= b and not any(x <= i <= y for x, y in skip)]

cut = []
for p in files:
    im = np.asarray(Image.open(p).convert('RGB')).astype(int)[8:-8, 8:-8]  # у видео бывают чёрные полосы по краям
    h, w, _ = im.shape
    border = np.concatenate([im[:8].reshape(-1, 3), im[-8:].reshape(-1, 3), im[:, :8].reshape(-1, 3), im[:, -8:].reshape(-1, 3)])
    bg = np.median(border, 0)
    dist = np.abs(im - bg).max(2)
    # Фон: близко к цвету края ИЛИ светлый серый без цвета (клетка, пол, тень). Дракон тёмный, рога цветные.
    light = im.min(2) > LIGHT
    gray = (im.max(2) - im.min(2)) < GRAY
    near = (dist < 28) | (light & gray)
    lab, _ = ndimage.label(near)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    back = np.isin(lab, list(edge))
    # Замкнутые кусочки фона (между хвостом и ногой и т.п.) — тоже прозрачные, если они не мелкие (глаза, блики)
    # Глаза — маленькие круглые пятна, их оставляем; убираем крупные и узкие вытянутые (щель под хвостом)
    # Глаза всегда рядом с рогами (светло-бежевые): мелкие дырки далеко от рогов — это щели (рука-тело, крыло-спина)
    horn = (im.min(2) > 110) & ((im.max(2) - im.min(2)) > 12) & ((im.max(2) - im.min(2)) < 70) & (im[..., 0] >= im[..., 2] + 8)
    horn = ndimage.binary_opening(horn, iterations=2)
    far = ndimage.distance_transform_edt(~horn) > 140 if horn.any() else np.zeros(horn.shape, bool)
    holes = []
    for i, sl in enumerate(ndimage.find_objects(lab)):
        if sl is None or (i + 1) in edge: continue
        m = lab[sl] == i + 1
        n = int(m.sum())
        hh, ww = sl[0].stop - sl[0].start, sl[1].stop - sl[1].start
        if n > 300 or (n > 25 and max(ww, hh) > 3 * min(ww, hh)) or (n > 25 and far[sl][m].all()): holes.append(i + 1)
    back |= np.isin(lab, holes)
    # Фигура = всё, что не фон; только самое большое пятно (без мусора по краям кадра)
    fg = ~back
    lab2, n2 = ndimage.label(fg)
    if n2 > 1:
        big = np.argmax(ndimage.sum(np.ones_like(lab2), lab2, range(1, n2 + 1))) + 1
        fg = ndimage.binary_fill_holes(lab2 == big) & fg
    # Срезать 1 px светлой каймы и перекрасить узкую полосу у края в тёмный контур
    fg = ndimage.binary_erosion(fg, iterations=1)
    band = fg & ~ndimage.binary_erosion(fg, iterations=3)
    dark = np.dstack([ndimage.minimum_filter(im[..., k], size=5) for k in range(3)])
    im = im.copy()
    im[band] = np.minimum(im[band], dark[band] + 25)
    alpha = np.clip(ndimage.gaussian_filter(fg.astype(float), 0.7) * 255, 0, 255)
    alpha[~ndimage.binary_dilation(fg, iterations=2)] = 0
    rgba = np.dstack([im, alpha]).astype(np.uint8)
    img = Image.fromarray(rgba, 'RGBA')
    if mirror: img = img.transpose(Image.FLIP_LEFT_RIGHT)
    cut.append(img)

# Общая рамка по всем кадрам, холст 16:9, фигура по центру
boxes = [c.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox() for c in cut]
x0 = min(bx[0] for bx in boxes); y0 = min(bx[1] for bx in boxes)
x1 = max(bx[2] for bx in boxes); y1 = max(bx[3] for bx in boxes)
bw, bh = x1 - x0, y1 - y0
W, H = 640, 360
s = min(W * 0.92 / bw, H * 0.9 / bh)
frames = []
for c in cut:
    f = c.crop((x0, y0, x1, y1)).resize((round(bw * s), round(bh * s)), Image.LANCZOS)
    canvas = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    canvas.paste(f, ((W - f.width) // 2, (H - f.height) // 2))
    frames.append(canvas)

seq = frames if loop else [frames[0]] * hold + frames + [frames[-1]] * hold + frames[::-1][1:-1]
fps = 24
SPEED = next((float(x[6:]) for x in extra if x.startswith('speed=')), 1.2)  # чуть быстрее, чем в видео
seq[0].save(out, save_all=True, append_images=seq[1:], duration=round(1000 / (fps * SPEED)), loop=0,
            quality=80, method=4, lossless=False, disposal=2, background=(0, 0, 0, 0))
seq[len(seq) // 3].save(out.replace('.webp', '-peek.png'))
shutil.rmtree(tmp)
print(out, len(seq), 'frames', os.path.getsize(out) // 1024, 'KB')
