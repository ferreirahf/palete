# Renders icons/icon.svg to the PNG sizes the app needs.
from pathlib import Path
from playwright.sync_api import sync_playwright
d = Path(__file__).parent.parent / 'icons'; svg = (d / 'icon.svg').read_text()
with sync_playwright() as p:
    b = p.chromium.launch()
    for name, size, zoom in [('icon-180', 180, 1.12), ('icon-192', 192, 1.12), ('icon-512', 512, 1.12), ('maskable-512', 512, .95)]:
        pg = b.new_page(viewport={'width': size, 'height': size})
        pg.set_content(f'<body style="margin:0;background:#24406e;overflow:hidden"><div style="width:{size}px;transform:scale({zoom})">{svg}</div>')
        pg.screenshot(path=str(d / f'{name}.png'))
    b.close()
