# Иконка из картинки на светлом фоне: убрать фон, обрезать по фигуре, квадрат 256 с прозрачностью
import sys, glob, os
import numpy as np
from PIL import Image
from scipy import ndimage
src, dst = sys.argv[1], sys.argv[2]
os.makedirs(dst, exist_ok=True)
for p in sorted(glob.glob(os.path.join(src, '*.jpg'))):
    im = np.asarray(Image.open(p).convert('RGB')).astype(int)
    border = np.concatenate([im[:6].reshape(-1, 3), im[-6:].reshape(-1, 3), im[:, :6].reshape(-1, 3), im[:, -6:].reshape(-1, 3)])
    bg = np.median(border, 0)
    dist = np.abs(im - bg).max(2)
    near = (dist < 30) | ((im.min(2) > 175) & ((im.max(2) - im.min(2)) < 18))
    lab, _ = ndimage.label(near)
    edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
    back = np.isin(lab, list(edge))
    # Дырки внутри фигуры (между лапой и телом) убираем, только если они чисто цвета фона; рога и глаза светлые, но не белые
    lab3, _ = ndimage.label((dist < 12) & ~back)
    for i, sl in enumerate(ndimage.find_objects(lab3)):
        if sl is None: continue
        m = lab3[sl] == i + 1
        if m.sum() > 0.004 * dist.size: back[sl] |= m  # крупные дырки — фон; белки глаз меньше, их оставляем
    fg = ~back
    lab2, n2 = ndimage.label(fg)
    if n2 > 1:
        sizes = ndimage.sum(np.ones_like(lab2), lab2, range(1, n2 + 1))
        keep = [i + 1 for i, s in enumerate(sizes) if s > sizes.max() * 0.02]  # фигура + коврик/стул, без мелкого мусора
        fg = np.isin(lab2, keep)
    fg = ndimage.binary_erosion(fg, iterations=1)
    band = fg & ~ndimage.binary_erosion(fg, iterations=2)
    dark = np.dstack([ndimage.minimum_filter(im[..., k], size=5) for k in range(3)])
    im = im.copy(); im[band] = np.minimum(im[band], dark[band] + 30)
    alpha = np.clip(ndimage.gaussian_filter(fg.astype(float), 0.8) * 255, 0, 255)
    img = Image.fromarray(np.dstack([im, alpha]).astype(np.uint8), 'RGBA')
    img = img.crop(img.getchannel('A').point(lambda v: 255 if v > 30 else 0).getbbox())
    s = 244 / max(img.size)
    img = img.resize((round(img.width * s), round(img.height * s)), Image.LANCZOS)
    c = Image.new('RGBA', (256, 256), (0, 0, 0, 0)); c.paste(img, ((256 - img.width) // 2, (256 - img.height) // 2))
    name = 'ex-' + os.path.splitext(os.path.basename(p))[0] + '.png'
    c.save(os.path.join(dst, name), optimize=True)
    print(name)
