"""Unabhängige Referenz für dblMaxFor: max. Anzahl Darts mit Doppel-Chance (Rest = 2–40 gerade oder 50,
Double-In eröffnet) über alle Dartfolgen, die zum Ergebnis passen. DP statt Brute-Force-Suche."""
import sys
from functools import lru_cache
SEGS = {(0, False)}
for n in range(1, 21):
    SEGS |= {(n, False), (2 * n, True), (3 * n, False)}
SEGS |= {(25, False), (50, True)}
SEGS = sorted(SEGS)
def target(r): return r == 50 or (2 <= r <= 40 and r % 2 == 0)
NEG = -1

@lru_cache(maxsize=None)
def f(rem, op, left):
    """Ergebnisse der restlichen `left` Darts: dict Ausgang → max. Doppel-Chancen.
    Ausgang: ('n', punkte) alle Darts geworfen · ('c', j) Checkout mit j-tem Dart · ('b',) überworfen."""
    res = {}
    def put(key, v):
        if res.get(key, NEG) < v: res[key] = v
    for v0, isd in SEGS:
        ch = 1 if (op and target(rem)) else 0
        op2, v = op, v0
        if not op2:
            if isd: op2 = True
            else: v = 0
        nr = rem - v
        if nr == 0 and isd:
            put(('c', 1), ch); continue
        if nr <= 1:
            put(('b',), ch); continue
        if left == 1:
            put(('n', v), ch); continue
        for key, c in f(nr, op2, left - 1).items():
            if key[0] == 'n': put(('n', key[1] + v), c + ch)
            elif key[0] == 'c': put(('c', key[1] + 1), c + ch)
            else: put(('b',), c + ch)
    return res

def ref(mode, pre, s, k, cd, op):
    r = f(pre, bool(op), k)
    if mode == 'n': return r.get(('n', s), NEG)
    if mode == 'b': return r.get(('b',), NEG)
    return r.get(('c', cd), NEG)

if __name__ == '__main__':
    sys.setrecursionlimit(10000)
    bad = n = 0
    for fn in sys.argv[1:]:
        for line in open(fn):
            mode, pre, s, k, cd, op, js = line.split('\t')
            n += 1
            exp = ref(mode, int(pre), int(s), int(k), int(cd), int(op))
            if exp != int(js):
                bad += 1
                if bad <= 30: print('DIFF', mode, pre, s, k, cd, op, 'js', js.strip(), 'ref', exp)
    print(f'{n} Kombinationen, {bad} Abweichungen')
