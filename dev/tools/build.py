import json, pathlib
T = pathlib.Path('/tmp/claude-0/s/054306745619/scratchpad/team')
src = T/'src'
levels = json.load(open(T/'levels.json'))
cos = json.load(open(T/'checkouts.json'))
lv = 'const LEVELS = [\n' + ',\n'.join(json.dumps(l, ensure_ascii=False, separators=(',',':')) for l in levels) + '\n];'
co = 'const CHECKOUTS = ' + json.dumps(cos, separators=(',',':')) + ';'
alt = json.load(open(T/'checkouts_alt.json'))
co += '\n/* Alternative Wege ohne Bull bzw. auf beliebte Doppel (aus checkouts_alt.json, erzeugt von checkouts_alt.py) */\nconst CHECKOUTS_ALT = ' + json.dumps(alt, separators=(',',':')) + ';'
board = (T/'proto/board.js').read_text()
js = '\n'.join([
  "'use strict';",
  '/* ===== Daten: 300 Level (aus levels.json) ===== */', lv,
  '/* ===== Checkout-Wege 2–170, Double-Out (aus checkouts.json) ===== */', co,
  '/* ===== Dartboard (inline SVG) ===== */', board,
  (src/'core.js').read_text(), (src/'engine.js').read_text(), (src/'bot.js').read_text(), (src/'ui1.js').read_text(), (src/'ui2.js').read_text(), (src/'ui4.js').read_text(), (src/'ui5.js').read_text(), (src/'ui3.js').read_text()])
html = f'''<!DOCTYPE html>
<html lang="de">
<head>
<title>Oche – Dart-Training</title>
<meta name="claude:search" content="Persönliche Dart-Trainings-App mit Level-Pfad aus 300 Challenges, 501-Training, Doppel- und Checkout-Drills und Statistik. Dunkler Kreidetafel-Look mit Dartboard-Heatmap. Ähnlich einem Dart-Trainer bzw. Darts-Scorer.">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@500;600;700;800&family=Barlow:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
{(src/'style.css').read_text()}
</style>
</head>
<body>
{(src/'body.html').read_text()}
<script>
{{
{js}
}}
</script>
</body>
</html>
'''
pathlib.Path('/home/user/dartapp/index.html').write_text(html)
print(len(html))
