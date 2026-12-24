"""Robi grafiki kart z arkuszy postaci (cztery widoki na szarym tle: przód, bok, tył, bok).

    python3 wioska-testy/karty.py KATALOG_Z_ARKUSZAMI wioska/postacie

Z każdego pliku NAZWA.png powstają NAZWA.webp (portret na kartę) i NAZWA-obrot.webp (cztery całe sylwetki obok siebie).
Tła i obrazy wydarzeń (SCENES) trafiają obok, do katalogu sceny, bez wycinania.
Szare tło jest wybielane, a CSS nakłada obraz przez „multiply”, więc postać stoi wprost na papierze karty.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

CELL = (480, 800)
CARD = (420, 560)
SCENES = {'tlo-menu-tv': ('menu', 1920), 'tlo-menu-telefon': ('menu-telefon', 1080), 'straznica': ('straznica', 1600), 'czarnonoc': ('czarnonoc', 1600), 'ostatnie-tchnienie': ('tchnienie', 1600), 'plac-noc': ('plac-noc', 1920), 'plac-dzien': ('plac-dzien', 1920), 'rewers': ('rewers', 600)}
KEYS = {'wioskowy-glupek': 'glupek', 'dziecko-niespodzianka': 'dziecko', 'sasiadka-z-okna': 'sasiadka', 'kochanka-czorta': 'kochanka'}  # pliki nazwane inaczej niż klucze w ROLES
HUTS = ('chata-swiatlo', 'chata-ciemna')


def whiten(img):
    """Dzieli przez jasność tła w każdym wierszu, więc tło razem z cieniem przy ziemi robi się białe."""
    a = np.asarray(img.convert('RGB')).astype(np.float32)
    back = np.percentile(a, 90, axis=1)
    k = max(3, a.shape[0] // 40) | 1
    pad = np.pad(back, ((k // 2, k // 2), (0, 0)), mode='edge')
    back = np.stack([np.convolve(pad[:, c], np.ones(k) / k, 'valid') for c in range(3)], 1)
    a = a / np.maximum(back[:, None], 1) * 1.05
    return Image.fromarray((np.clip(a, 0, 1) * 255).astype(np.uint8))


def views(img):
    """Cztery postacie jako (pole, obraz bez sąsiadów). Każda plama tuszu należy do tej ćwiartki, w której ma środek."""
    ink = np.asarray(img.convert('L')) < 215
    h, w = ink.shape
    ink[: h // 100] = ink[-h // 100:] = False
    labels, n = ndimage.label(ndimage.binary_dilation(ink, iterations=2))
    size = ndimage.sum_labels(ink, labels, range(1, n + 1))
    centre = np.array(ndimage.center_of_mass(ink, labels, range(1, n + 1)))[:, 1]
    cols = ink.sum(0)
    edges = [0]
    for q in (1, 2, 3):  # granica: najluźniejsza kolumna w okolicy ćwiartki
        lo, hi = int(w * (q / 4 - 0.06)), int(w * (q / 4 + 0.06))
        edges.append(lo + int(np.argmin(np.convolve(cols[lo:hi], np.ones(5), 'same'))))
    edges.append(w)
    owner = np.concatenate([[-1], np.searchsorted(edges, centre, 'right') - 1])
    owner[1:][size < h * w / 40000] = -1
    span = [np.ptp(np.flatnonzero((labels == i + 1).any(0))) for i in range(n)]
    pixels = np.asarray(img)
    out = []
    for v in range(4):
        mine = np.isin(labels, np.flatnonzero(owner == v))
        for i in np.flatnonzero(np.array(span) > w * 0.36) + 1:  # postacie zrośnięte w jedną plamę dzielimy prostą granicą
            mine &= labels != i
            mine[:, edges[v]:edges[v + 1]] |= (labels == i)[:, edges[v]:edges[v + 1]]
        body = mine & ink
        xs, ys = np.flatnonzero(body.sum(0) > 1), np.flatnonzero(body.sum(1) > 1)
        others = ndimage.binary_dilation((labels > 0) & ~mine, iterations=2) & ~mine
        clean = np.where(others[..., None], 255, pixels).astype(np.uint8)
        out.append(((int(xs[0]), int(ys[0]), int(xs[-1]) + 1, int(ys[-1]) + 1), Image.fromarray(clean), body))
    return out


def scene(src, out):
    name, width = SCENES[src.stem.removesuffix('-podglad')]
    img = Image.open(src).convert('RGB')
    if img.width > width:
        img = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
    out.mkdir(exist_ok=True)
    img.save(out / f'{name}.webp', quality=80, method=6)
    return name, img.size


def huts(folder, out):
    """Obie chaty w tej samej ramce, z przezroczystym tłem. Ramkę wyznacza chata ze światłem, dół ramki to próg."""
    found = {n: next((f for f in sorted(folder.iterdir()) if f.stem.removesuffix('-podglad') == n), None) for n in HUTS}
    if not all(found.values()):
        return
    for n, f in found.items():
        img = Image.open(f).convert('RGB')
        a = np.asarray(img).astype(np.float32)
        back = np.median(np.concatenate([a[:8].reshape(-1, 3), a[:, :8].reshape(-1, 3), a[:, -8:].reshape(-1, 3)]), 0)
        far = np.abs(a - back).max(2)
        solid = ndimage.binary_fill_holes(ndimage.binary_opening(far > 34, iterations=1))
        labels, n_parts = ndimage.label(solid)
        solid = labels == 1 + int(np.argmax(ndimage.sum_labels(solid, labels, range(1, n_parts + 1))))
        soft = np.clip(ndimage.gaussian_filter(ndimage.binary_erosion(solid, iterations=1).astype(np.float32), 0.9), 0, 1)
        ys, xs = np.flatnonzero(solid.any(1)), np.flatnonzero(solid.any(0))
        side = max(np.ptp(xs), np.ptp(ys)) + 8
        x0, y0 = int((xs[0] + xs[-1] - side) / 2), int(ys[-1] + 4 - side)
        rgba = Image.fromarray(np.dstack([a, soft * 255]).astype(np.uint8), 'RGBA')
        out.mkdir(exist_ok=True)
        rgba.crop((x0, y0, x0 + side, y0 + side)).resize((420, 420), Image.LANCZOS).save(out / f'{n}.webp', quality=84, method=6)


def make(src, out):
    name = src.stem.removesuffix('-podglad')
    name = KEYS.get(name, name)
    img = whiten(Image.open(src))
    found = views(img)
    boxes = [f[0] for f in found]
    scale = min(min((CELL[0] - 8) / (x1 - x0), (CELL[1] - 16) / (y1 - y0)) for x0, y0, x1, y1 in boxes)
    strip = Image.new('RGB', (CELL[0] * 4, CELL[1]), 'white')
    for i, (x0, y0, x1, y1) in enumerate(boxes):
        v = found[i][1].crop((x0, y0, x1, y1))
        v = v.resize((max(1, round(v.width * scale)), max(1, round(v.height * scale))), Image.LANCZOS)
        strip.paste(v, (i * CELL[0] + (CELL[0] - v.width) // 2, CELL[1] - 8 - v.height))
    strip.save(out / f'{name}-obrot.webp', quality=80, method=6)

    (x0, y0, x1, y1), front, ink = found[0]
    tall = y1 - y0
    body = np.flatnonzero(ink[y0 + int(tall * 0.2):y0 + int(tall * 0.5), x0:x1].mean(0) > 0.55)
    mid = x0 + (body[0] + body[-1]) / 2 if len(body) else (x0 + x1) / 2
    ch = tall * 0.62
    cw = ch * CARD[0] / CARD[1]
    box = [round(v) for v in (mid - cw / 2, y0 - tall * 0.02, mid + cw / 2, y0 - tall * 0.02 + ch)]
    card = Image.new('RGB', (box[2] - box[0], box[3] - box[1]), 'white')
    left, right = max(box[0], 0), min(box[2], img.width)
    card.paste(front.crop((left, max(box[1], 0), right, box[3])), (left - box[0], max(box[1], 0) - box[1]))
    card.resize(CARD, Image.LANCZOS).save(out / f'{name}.webp', quality=82, method=6)
    return name, boxes


if __name__ == '__main__':
    src, out = Path(sys.argv[1]), Path(sys.argv[2])
    out.mkdir(parents=True, exist_ok=True)
    for f in sorted(src.iterdir()):
        if f.stem.removesuffix('-podglad') in HUTS:
            continue
        if f.suffix.lower() in ('.png', '.jpg', '.jpeg', '.webp'):
            print(*(scene(f, out.parent / 'sceny') if f.stem.removesuffix('-podglad') in SCENES else make(f, out)))
    huts(src, out.parent / 'sceny')
