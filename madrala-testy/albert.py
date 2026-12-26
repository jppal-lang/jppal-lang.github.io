"""Składa warstwy animowanego Alberta z obrazów z ChatGPT.
Użycie: python3 madrala-testy/albert.py <folder z PNG> madrala/albert
Potrzebne pliki 1024x1536: mila (przezroczyste tło), mowi, mowi-pol, mrugniecie, kpi, krzywi-sie, zachwyt
oraz pozy na zielonym tle: poza-palec, poza-skrzyzowane, poza-ramiona, poza-radosc, poza-sernik, poza-knuje."""
import sys
from collections import deque
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
BOX = (0, 0, 1024, 1536)
SCALE = 0.5
load = lambda k: Image.open(SRC + k + '.png').convert('RGBA')


def poly(points, blur):
    m = Image.new('L', BOX[2:], 0)
    ImageDraw.Draw(m).polygon(points, fill=255)
    return m.filter(ImageFilter.GaussianBlur(blur))


def matte(im, empty):
    """Kratka w tle jest wrysowana w obraz: zalewamy ją od miejsc pustych w obrazie `mila`, ciemny kontur zatrzymuje zalewanie."""
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    free = (a.min(2) > 205) & (a.max(2) - a.min(2) < 14)
    seen = np.zeros(free.shape, bool)
    h, w = free.shape
    q = deque(map(tuple, np.argwhere(empty & free)))
    while q:
        y, x = q.popleft()
        if 0 <= y < h and 0 <= x < w and free[y, x] and not seen[y, x]:
            seen[y, x] = True
            q.extend(((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)))
    bg = Image.fromarray((seen * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    return bg.point(lambda v: 255 - v).filter(ImageFilter.GaussianBlur(1))


def unkey(im):
    """Wycina czyste zielone tło razem z zieloną obwódką; mały listek mięty na serniku zostaje."""
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    key = Image.fromarray((((g > 185) & (r < 110) & (b < 110)) * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5))
    alpha = key.point(lambda v: 255 - v).filter(ImageFilter.GaussianBlur(1))
    near = np.asarray(key.filter(ImageFilter.MaxFilter(9))) > 0
    a[..., 1] = np.where(near, np.minimum(g, np.maximum(r, b)), g)
    out = Image.fromarray(a.astype(np.uint8)).convert('RGBA')
    out.putalpha(alpha)
    return out


def masked(im, *masks):
    a = np.asarray(im.getchannel('A')).astype(np.float32) / 255
    for m in masks:
        a = a * (np.asarray(m).astype(np.float32) / 255)
    im = im.copy()
    im.putalpha(Image.fromarray((a * 255).astype(np.uint8)))
    return im


def save(im, name):
    im.resize((int(im.width * SCALE), int(im.height * SCALE)), Image.LANCZOS).save(f'{OUT}{name}.webp', quality=86, method=6)


CHALK = [(0, 602), (214, 602), (222, 585), (256, 584), (278, 608), (264, 650), (300, 690), (400, 688)]
JAW = [(420, 700), (505, 744), (610, 756), (700, 720), (770, 668), (812, 610)]
HEAD = [(0, 0), (1023, 0), (1023, 640), (900, 640)] + JAW[::-1] + CHALK[::-1]
NECK = [(0, 1536)] + CHALK + [(425, 672), (505, 690), (610, 700), (700, 670), (790, 640), (1023, 640), (1023, 1536)]
POSE = [(0, 602), (190, 602), (215, 645), (275, 645), (300, 670), (400, 688)]
ARMS = [(0, 1536)] + POSE + NECK[1 + len(CHALK):]
# palec z pozy `palec` sięga wyżej niż linia, pod którą zaczyna się tułów
FINGER = [(0, 1536), (0, 620), (96, 600), (100, 505), (172, 505), (190, 602)] + POSE[2:] + [(425, 672), (505, 690), (610, 700), (700, 670), (790, 640), (1023, 640), (1023, 1536)]
EYES = [(352, 420), (366, 330), (400, 268), (480, 236), (640, 208), (705, 222), (728, 300), (752, 390), (778, 470), (740, 545), (700, 580), (600, 580), (420, 580), (380, 520)]
MOUTH = [(392, 560), (440, 552), (540, 552), (575, 566), (640, 568), (690, 545), (735, 505), (800, 480), (905, 490), (905, 640), (812, 660), (770, 700), (700, 750), (610, 790), (505, 778), (436, 712), (404, 670), (384, 620)]

if __name__ == '__main__':
    mila = load('mila')
    empty = np.asarray(mila.getchannel('A')) == 0
    save(masked(mila, poly(NECK, 2)), 'cialo-kreda')
    for name in ('palec', 'skrzyzowane', 'ramiona', 'radosc', 'sernik', 'knuje'):
        save(masked(unkey(load('poza-' + name)), poly(FINGER if name == 'palec' else ARMS, 2)), 'cialo-' + name)
    save(masked(mila, poly(HEAD, 2)), 'glowa')
    for name, src in {'oczy-mila': 'mowi-pol', 'oczy-mrug': 'mrugniecie', 'oczy-kpi': 'kpi', 'oczy-zla': 'krzywi-sie', 'oczy-zachwyt': 'zachwyt'}.items():
        save(masked(load(src), poly(EYES, 7)), name)
    for name, src in {'usta-mila': 'mrugniecie', 'usta-pol': 'mowi-pol', 'usta-mowi': 'mowi', 'usta-kpi': 'kpi', 'usta-zla': 'krzywi-sie', 'usta-zachwyt': 'zachwyt'}.items():
        im = load(src)
        save(masked(im, poly(MOUTH, 6), matte(im, empty)), name)
