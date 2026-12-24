"""Robi krótkie sceny na ekran TV i dźwięki z materiałów zwiastuna (potrzebny ffmpeg).

    python3 wioska-testy/filmy.py KATALOG_SCEN MUZYKA.mp3 wioska/filmy [NAZWA...]

Każda scena to NAZWA.mp4 (720p, bez dźwięku) i NAZWA.webp (kadr, gdy filmu nie ma albo ekran jest za słaby).
"""
import subprocess as sp
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

# nazwa: (numer pliku, od, do, tempo, zapętlona, przybliżenie)
FILMS = {
    'okna': ('05', 0, 6, 1, True, 1), 'las': ('02', 0, 5.5, 1, False, 1), 'ognisko': ('40', 0.2, 6, 1, True, 1),
    'oczy-starca': ('41', 1.5, 5.8, 1, False, 1), 'oczy-dziecka': ('42', 1, 5.5, 1, False, 1), 'oczy-kobiety': ('43', 0.5, 5, 1, False, 1),
    'cicho': ('08', 1.8, 6, 1, False, 1), 'zmrok': ('27', 0, 6, 1.2, False, 1), 'domy': ('34', 0, 5.8, 1.1, False, 1),
    'poscig': ('31', 0.8, 5.8, 1, False, 1), 'studnia': ('03', 0, 5, 1, False, 1), 'swit': ('32', 0.3, 6, 0.8, False, 1),
    'okno': ('14', 1.8, 6, 1, False, 1), 'zacmienie': ('28', 0.5, 6, 0.9, False, 1), 'droga': ('21', 0.6, 5.8, 1, False, 1),
    'srebro': ('29', 0, 5.8, 1, False, 1), 'krag': ('07', 0, 5.5, 1, False, 1), 'dzwon': ('06', 0, 1.9, 0.5, False, 1),
    'taniec': ('26', 0.2, 6, 1, True, 1.06), 'czort': ('13', 0, 6, 0.9, False, 1),
    'siada': ('23', 0.3, 5.8, 1, False, 1), 'guslarz': ('01', 0.2, 5.8, 1, False, 1), 'latarnia': ('15', 0.3, 5.8, 1, False, 1), 'lan': ('20', 0.2, 5.8, 1, False, 1),
    'chleb': ('22', 0.5, 5.8, 1, False, 1), 'progi': ('33', 0.2, 5.6, 1, False, 1), 'jasnowidzka': ('09', 0.5, 5.8, 1, False, 1), 'wiedzma': ('10', 0.2, 5.8, 1, False, 1),
    'kogut': ('50', 0, 4, 0.85, False, 1), 'mgla': ('51', 0, 4, 0.85, False, 1), 'popiol': ('53', 0, 4, 0.85, False, 1),
    'okiennice': ('52', 0.4, 4, 0.8, False, 1), 'zurawie': ('54', 0, 4, 0.85, False, 1),
    'sowa': ('60', 0, 4, 0.85, False, 1), 'mgla-noc': ('61', 0, 4, 0.85, False, 1), 'wilki': ('62', 0, 4, 0.85, False, 1), 'cien': ('63', 0, 4, 0.85, False, 1),
    'kot': ('64', 0, 4, 0.85, False, 1), 'mlyn': ('65', 0, 4, 0.85, False, 1), 'swieca': ('66', 0, 4, 1, False, 1), 'okiennica': ('67', 0, 4, 1, False, 1),
    'uderzenie': ('68', 0, 4, 0.9, False, 1), 'dzwonnica': ('69', 0, 4, 0.9, False, 1), 'dlonie': ('70', 0, 4, 0.85, False, 1),
    'karty': ('71', 0, 4, 0.85, False, 1), 'karta-iskry': ('72', 0, 4, 0.85, False, 1),
    'grabarz': ('25', 0.2, 5.6, 1, False, 1.06), 'drzwi': ('30', 0.3, 5.8, 1, False, 1),
}
BLEND = 0.8  # sekundy przenikania końca z początkiem w scenach zapętlonych


def run(*args):
    sp.run(['ffmpeg', '-v', 'error', '-y', '-threads', '2', *map(str, args)], check=True)


def film(src, out, name):
    no, a, b, speed, loop, zoom = FILMS[name]
    f = next(src.glob(f'{no}-*.mp4'))
    size = f'scale={round(640 * zoom) * 2}:-2,crop=1280:720'
    slow = ',minterpolate=fps=24:mi_mode=mci' if speed < 0.7 else ',fps=24'
    chain = f'[0:v]trim={a}:{b},setpts=(PTS-STARTPTS)/{speed}{slow},{size},format=yuv420p'
    if loop:
        long = (b - a) / speed
        chain += (f',split[x][y];[x]trim={BLEND}:{long},setpts=PTS-STARTPTS,settb=1/24[p];[y]trim=0:{BLEND},setpts=PTS-STARTPTS,settb=1/24[q];'
                  f'[p][q]xfade=duration={BLEND - 0.05}:offset={long - 2 * BLEND}')
    mp4 = out / f'{name}.mp4'
    run('-i', f, '-filter_complex', chain + '[v]', '-map', '[v]', '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', 27, '-movflags', '+faststart', mp4)
    run('-sseof', {'okno': -2.4, 'swieca': -0.5, 'okiennica': -0.5}.get(name, -1.2), '-i', mp4, '-frames:v', 1, '-c:v', 'libwebp', '-quality', 76, out / f'{name}.webp')


def sound(out, name, src, a, b, blend, *filters):
    """Pętla dźwięku (blend > 0) albo pojedyncze uderzenie."""
    if blend:
        first, chain = a + blend, f'[0:a][1:a]acrossfade=d={blend}:c1=qsin:c2=qsin'
    else:
        first, chain = a, f'[0:a]afade=out:st={b - a - 1.5}:d=1.5'
    run('-ss', first, '-to', b, '-i', src, '-ss', a, '-t', blend or 1, '-i', src, '-filter_complex', ','.join([chain, *filters]) + '[s]', '-map', '[s]', '-vn', '-c:a', 'libmp3lame', '-b:a', '96k', out / f'{name}.mp3')


if __name__ == '__main__':
    src, music, out = map(Path, sys.argv[1:4])
    out.mkdir(parents=True, exist_ok=True)
    with ThreadPoolExecutor(3) as pool:
        list(pool.map(lambda n: film(src, out, n), sys.argv[4:] or FILMS))
    if not sys.argv[4:]:
        for name, file in {'kogut': 'kogut', 'sowa': 'sowa', 'uderzenie': 'dzwon-uderzenie', 'trzask': 'trzask-okiennicy'}.items():
            run('-i', music.parent / f'{file}.mp3', '-vn', '-c:a', 'libmp3lame', '-b:a', '96k', out / f'{name}.mp3')
        sound(out, 'groza', music, 5, 23, 3, 'volume=4dB')
        sound(out, 'bebny', music, 52, 76, 1)
        sound(out, 'cios', music, 35.9, 40, 0)
        sound(out, 'final', music, 82, 89, 0)
        sound(out, 'ogien', next(src.glob('40-*.mp4')), 0.2, 6, 1, 'volume=14dB', 'alimiter')
