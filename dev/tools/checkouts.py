import json, pathlib
DATA = pathlib.Path(__file__).resolve().parent.parent / "data"
T={}
# 2-40 even + odd small
for n in range(2,41,2): T[n]=f"D{n//2}"
odd={3:"S1 D1",5:"S1 D2",7:"S3 D2",9:"S1 D4",11:"S3 D4",13:"S5 D4",15:"S7 D4",17:"S1 D8",19:"S3 D8",21:"S5 D8",23:"S7 D8",25:"S9 D8",27:"S11 D8",29:"S13 D8",31:"S15 D8",33:"S1 D16",35:"S3 D16",37:"S5 D16",39:"S7 D16"}
T.update(odd)
for n in range(41,53): T[n]=f"S{n-32} D16"
T[46]="S6 D20"; T[50]="BULL"
for n in range(53,61): T[n]=f"S{n-40} D20"
two={61:"T15 D8",62:"T10 D16",63:"T13 D12",64:"T16 D8",65:"T19 D4",66:"T10 D18",67:"T17 D8",68:"T20 D4",69:"T19 D6",70:"T18 D8",
71:"T13 D16",72:"T16 D12",73:"T19 D8",74:"T14 D16",75:"T17 D12",76:"T20 D8",77:"T19 D10",78:"T18 D12",79:"T19 D11",80:"T20 D10",
81:"T19 D12",82:"BULL D16",83:"T17 D16",84:"T20 D12",85:"T15 D20",86:"T18 D16",87:"T17 D18",88:"T20 D14",89:"T19 D16",90:"T20 D15",
91:"T17 D20",92:"T20 D16",93:"T19 D18",94:"T18 D20",95:"T19 D19",96:"T20 D18",97:"T19 D20",98:"T20 D19",99:"T19 S10 D16",100:"T20 D20",
101:"T17 BULL",102:"T20 S10 D16",103:"T19 S6 D20",104:"T18 BULL",105:"T20 S13 D16",106:"T20 S6 D20",107:"T19 BULL",108:"T20 S16 D16",109:"T20 S17 D16",110:"T20 BULL",
111:"T20 S19 D16",112:"T20 S20 D16",113:"T20 S13 D20",114:"T20 S14 D20",115:"T20 S15 D20",116:"T20 S16 D20",117:"T20 S17 D20",118:"T20 S18 D20",119:"T19 T12 D13",120:"T20 S20 D20",
121:"T20 T11 D14",122:"T18 T20 D4",123:"T19 T16 D9",124:"T20 T14 D11",125:"25 T20 D20",126:"T19 T19 D6",127:"T20 T17 D8",128:"T18 T14 D16",129:"T19 T16 D12",130:"T20 T20 D5",
131:"T20 T13 D16",132:"BULL BULL D16",133:"T20 T19 D8",134:"T20 T14 D16",135:"T20 T17 D12",136:"T20 T20 D8",137:"T20 T19 D10",138:"T20 T18 D12",139:"T19 T14 D20",140:"T20 T20 D10",
141:"T20 T19 D12",142:"T20 T14 D20",143:"T20 T17 D16",144:"T20 T20 D12",145:"T20 T15 D20",146:"T20 T18 D16",147:"T20 T17 D18",148:"T20 T16 D20",149:"T20 T19 D16",150:"T20 T18 D18",
151:"T20 T17 D20",152:"T20 T20 D16",153:"T20 T19 D18",154:"T20 T18 D20",155:"T20 T19 D19",156:"T20 T20 D18",157:"T20 T19 D20",158:"T20 T20 D19",160:"T20 T20 D20",
161:"T20 T17 BULL",164:"T20 T18 BULL",167:"T20 T19 BULL",170:"T20 T20 BULL"}
T.update(two)
def val(s):
    if s=="BULL": return 50
    if s=="25": return 25
    m={"S":1,"D":2,"T":3}[s[0]]; v=int(s[1:]); assert 1<=v<=20; return m*v
BOGEY={169,168,166,165,163,162,159}
for n in range(2,171):
    if n in BOGEY: assert n not in T; continue
    p=T[n].split(); assert len(p)<=3
    assert sum(map(val,p))==n,(n,p)
    assert p[-1]=="BULL" or p[-1].startswith("D"),(n,p)
assert set(T)|BOGEY==set(range(2,171))
out={str(k):T[k] for k in sorted(T)}
json.dump(out,open(DATA / "checkouts.json","w"),separators=(",",":"))
print("OK",len(out))
