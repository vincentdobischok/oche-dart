import json, itertools, sys, pathlib
DATA = pathlib.Path(__file__).resolve().parent.parent / 'data'
MAIN = {int(k): v.split() for k, v in json.load(open(DATA / 'checkouts.json')).items()}
ALT = json.load(open(DATA / 'checkouts_alt.json'))
SEGS = [f'{m}{n}' for m in 'SDT' for n in range(1, 21)] + ['25', 'BULL']
val = lambda s: 50 if s == 'BULL' else 25 if s == '25' else {'S':1,'D':2,'T':3}[s[0]]*int(s[1:])
dbl = lambda s: s == 'BULL' or s[0] == 'D'
bull = lambda rt: any(s in ('BULL','25') for s in rt)
def nobull_exists(r, n):
    for m in range(1, n+1):
        for p in itertools.product([s for s in SEGS if s not in ('BULL','25')], repeat=m-1):
            rest = r - sum(map(val, p))
            if 2 <= rest <= 40 and rest % 2 == 0: return True
    return False
err = 0; warn = []
for k, tab in (('3', 3), ('2', 2)):
    for r in range(2, 171):
        main = MAIN.get(r); a = ALT[k].get(str(r))
        if main is None:
            if a: print('ERR alt ohne Hauptweg', k, r); err += 1
            continue
        if len(main) > tab:
            if a: print('ERR alt obwohl Hauptweg zu lang', k, r, a); err += 1
            continue
        if bull(main) and nobull_exists(r, tab) and not a: print('ERR keine Bull-freie Alt', k, r, main); err += 1
        if not a: continue
        rt = a.split()
        ok = all(s in SEGS for s in rt) and sum(map(val, rt)) == r and dbl(rt[-1]) and len(rt) <= tab and rt != main and not bull(rt)
        if not ok: print('ERR ungültig', k, r, rt, main); err += 1
        if sum(1 for s in rt[:-1] if dbl(s)): warn.append(f'{k} {r} Doppel-Setup {rt}')
        if len(rt) > len(main) + 1: warn.append(f'{k} {r} viel länger {rt} vs {main}')
print('Fehler', err); print('\n'.join(warn))
missing = [(k, r) for k in '32' for r in range(2, 171) if r in MAIN and len(MAIN[r]) <= int(k) and str(r) not in ALT[k]]
print('ohne Alt:', missing)
