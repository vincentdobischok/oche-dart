"""Alternative Checkout-Wege (2–170, Double-Out) – erzeugt checkouts_alt.json.
Tabelle "3": Weg mit max. 3 Darts, Tabelle "2": mit max. 2 Darts (wenn nur noch 2 Darts übrig sind).
Regeln:
 (a) Enthält der Hauptweg BULL/25 → bester Weg ohne BULL/25 (sonst keine Alternative).
 (c) Gerader Rest ≤ 40 → klassischer Split auf ein kleineres Doppel (40 → S20 D10), bei ungerader Hälfte ein Setup-Single (38 → S6 D16).
 (b) Sonst ein anderer sinnvoller Weg: anderer erster Dart oder anderes Ziel-Doppel; beliebte Doppel und robuste Setups bevorzugt.
"""
import json, itertools, pathlib
DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
has_bull = lambda rt: any(s in ('BULL', '25') for s in rt)
MAIN = {int(k): v.split() for k, v in json.load(open(DATA / 'checkouts.json')).items()}
SEGS = [f'{m}{n}' for m in 'SDT' for n in range(1, 21)] + ['25', 'BULL']
def val(s):
    if s == 'BULL': return 50
    if s == '25': return 25
    return {'S': 1, 'D': 2, 'T': 3}[s[0]] * int(s[1:])
is_dbl = lambda s: s == 'BULL' or s[0] == 'D'
FINALS = [s for s in SEGS if is_dbl(s)]
def routes(r, maxd):
    out = []
    for n in range(1, maxd + 1):
        for pre in itertools.product(SEGS, repeat=n - 1):
            rest = r - sum(map(val, pre))
            for f in FINALS:
                if val(f) == rest: out.append(list(pre) + [f])
    return out
CACHE = {}
def exists(r, n):
    if r < 2 or n < 1: return False
    k = (r, n)
    if k not in CACHE: CACHE[k] = any(True for _ in routes(r, n)) if r <= 170 else False
    return CACHE[k]
def exists_nobull(r, n):
    if r < 2 or n < 1 or r > 170: return False
    return any(not has_bull(rt) for rt in routes(r, n))
POP = {'D20': 8, 'D16': 9, 'D8': 6, 'D10': 7, 'D12': 5, 'D18': 5, 'D4': 4}
def score(rt, r, main_len):
    sc = POP.get(rt[-1], 0) - 2 * len(rt) - 20 * max(0, len(rt) - main_len)
    if rt[-1][0] == 'D' and int(rt[-1][1:]) % 2 == 0: sc += 2           # Fehlwurf ins Single lässt noch ein Doppel
    if len(rt) >= 2 and rt[0][0] == 'T':                                # Single statt Triple getroffen: noch checkbar?
        left = r - int(rt[0][1:])
        sc += 5 if exists_nobull(left, len(rt) - 1) else 2 if exists(left, len(rt) - 1) else -3
    for s in rt[:-1]:
        if s[0] == 'S': sc += 6                                         # Single-Setup ist für Einsteiger am sichersten
        if s[0] == 'D': sc -= 20                                        # Doppel als Setup ist unüblich
    for s in rt[1:-1]:
        if s[0] == 'T': sc -= 2
    for s in rt[:-1]:
        if s[0] == 'T' and int(s[1:]) < 7: sc -= 6                        # Triple 1–6 als Setup ist unüblich
    if rt[-1][0] == 'D' and int(rt[-1][1:]) <= 3 and r > 40: sc -= 8       # D1–D3 nur als letzter Notnagel
    if rt[0] in ('T20', 'T19'): sc += 1
    elif rt[0][0] == 'T': sc -= 1
    return sc
LEAVES = [32, 16, 8, 24, 40, 20, 36, 12, 4]
def alt_for(r, maxd):
    main = MAIN.get(r)
    if not main or len(main) > maxd: return None
    if r <= 40 and r % 2 == 0:
        h = r // 2
        if h % 2 == 0 and h <= 20 and 2 <= maxd: return [f'S{h}', f'D{h // 2}']
        for lv in LEAVES:
            x = r - lv
            if 1 <= x <= 20 and maxd >= 2: return [f'S{x}', f'D{lv // 2}']
        return None
    # Alternativen sind für Einsteiger gedacht: nie über Bull/25
    cands = [rt for rt in routes(r, maxd) if rt != main and not has_bull(rt)]
    if not has_bull(main):
        cands = [rt for rt in cands if (rt[0] != main[0] or rt[-1] != main[-1]) and sorted(rt) != sorted(main)]
    if not cands: return None
    return max(cands, key=lambda rt: (score(rt, r, len(main)), -len(rt), [val(s) for s in rt]))
def verify(r, rt, maxd):
    assert all(s in SEGS for s in rt), (r, rt)
    assert 1 <= len(rt) <= maxd, (r, rt)
    assert sum(map(val, rt)) == r, (r, rt)
    assert is_dbl(rt[-1]), (r, rt)
out = {}
for maxd in (3, 2):
    t = {}
    for r in range(2, 171):
        a = alt_for(r, maxd)
        if a:
            verify(r, a, maxd)
            assert a != MAIN[r]
            assert not has_bull(a)
            t[str(r)] = ' '.join(a)
    out[str(maxd)] = t
json.dump(out, open(DATA / 'checkouts_alt.json', 'w'), separators=(',', ':'))
for r in [170, 167, 164, 161, 160, 141, 121, 110, 101, 100, 99, 81, 61, 50, 40, 38, 32, 25, 3]:
    print(f"{r:>3}: {' '.join(MAIN.get(r, ['–'])):<14} | oder: {out['3'].get(str(r), '–'):<14} | 2 Darts: {out['2'].get(str(r), '–')}")
print('Alternativen (3 Darts):', len(out['3']), ' (2 Darts):', len(out['2']), ' alle verifiziert')
