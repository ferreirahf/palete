# Renders tools/music.js to the files in audio/ (needs playwright and ffmpeg).
import base64, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root = Path(__file__).parent.parent
code = (root / 'tools/music.js').read_text().replace('export ', '')
(root / 'audio').mkdir(exist_ok=True)
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    for name, pad in [('music', .25), ('cheer', 0), ('lose', 0)]:
        pcm = pg.evaluate('async () => {' + code + f'''
          const x = await {name}(44100), pad = Math.round(44100 * {pad}), n = x.length;
          const a = new Int16Array(n + 2 * pad); for (let i = 0; i < a.length; i++) a[i] = 32767 * x[(i - pad + n) % n];
          const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
          return btoa(s); }}''')
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', '44100', '-ac', '1', '-i', '-', '-b:a', '96k', str(root / f'audio/{name}.mp3')], input=base64.b64decode(pcm), check=True)
    b.close()
