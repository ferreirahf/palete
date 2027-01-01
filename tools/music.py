# Renders tools/music.js to audio/music.mp3 (needs playwright and ffmpeg).
import base64, subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright
root = Path(__file__).parent.parent
code = (root / 'tools/music.js').read_text().replace('export ', '')
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page()
    out = pg.evaluate('async () => {' + code + """
      const { samples, rate } = await renderLoop(), pad = Math.round(rate * .25), n = samples.length;
      const a = new Int16Array(n + 2 * pad); for (let i = 0; i < a.length; i++) a[i] = 32767 * samples[(i - pad + n) % n];
      const u = new Uint8Array(a.buffer); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192));
      return { pcm: btoa(s), rate }; }""")
    b.close()
(root / 'audio').mkdir(exist_ok=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 's16le', '-ar', str(out['rate']), '-ac', '1', '-i', '-', '-b:a', '96k', str(root / 'audio/music.mp3')], input=base64.b64decode(out['pcm']), check=True)
