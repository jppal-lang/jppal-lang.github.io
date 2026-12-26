"""Liczy ruch ust z nagrań: madrala/glos/*.mp3 -> madrala/glos/index.json (jedna cyfra 0-2 na 80 ms).
Użycie: python3 madrala-testy/usta.py madrala/glos   (potrzebny ffmpeg)"""
import glob
import json
import os
import subprocess
import sys

import numpy as np

RATE, STEP = 16000, 1280


def lips(path):
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-ac', '1', '-ar', str(RATE), '-f', 's16le', '-'], capture_output=True, check=True).stdout
    a = np.frombuffer(raw, np.int16).astype(np.float32)
    a = a[:len(a) // STEP * STEP].reshape(-1, STEP)
    loud = np.sqrt((a ** 2).mean(1))
    top = np.percentile(loud, 92) or 1
    return ''.join('0' if v < 0.16 * top else '1' if v < 0.6 * top else '2' for v in loud)


if __name__ == '__main__':
    folder = sys.argv[1]
    out = {os.path.basename(p)[:-4]: lips(p) for p in sorted(glob.glob(folder + '/*.mp3'))}
    with open(folder + '/index.json', 'w') as f:
        json.dump(out, f, separators=(',', ':'))
        f.write('\n')
    print(len(out), 'nagrań')
