"""Build the portable dashboard with only the original six synthetic batches per day."""
from pathlib import Path
import json
import tempfile
import engine

root = Path(__file__).resolve().parent
web = root / "web"
with tempfile.TemporaryDirectory() as tmp:
    original = engine.DATA
    try:
        engine.DATA = Path(tmp) / "seed.csv"
        engine.generate(engine.date(2026, 12, 15))
        seed = engine.DATA.read_text()
    finally:
        engine.DATA = original
html = (web / "index.html").read_text(encoding="utf8")
html = html.replace('<link rel="stylesheet" href="/style.css">', '<style>' + (web / 'style.css').read_text() + '</style>')
html = html.replace('Synthetic starting data', 'Synthetic data · Changes stay in this tab')
html = html.replace('Add a separate batch for today.', 'Demo mode · Changes stay in this tab today.')
html = html.replace('Python sums', 'The dashboard sums')
js = 'const csv=' + json.dumps(seed) + '\n' + (web / 'demo.js').read_text(encoding="utf8")
js += '\n' + (web / 'app.js').read_text(encoding="utf8").replace('await fetch(', 'await demoRequest(')
html = html.replace('<script src="/app.js"></script>', '<script>' + js + '</script>')
(root / 'index.html').write_text(html, encoding='utf8')

