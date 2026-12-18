import json, math
BOGEY={169,168,166,165,163,162,159}
def A(n): return 26+47*(n-1)/299
def pD(a): return 0.06+0.0038*(a-26)
def pT(a): return 0.03+0.0035*(a-26)
def pB(a): return 0.08+0.005*(a-26)
def r(x): return int(math.floor(x+0.5))
def r5(x): return 5*r(x/5)
def mulberry32(a):
    a&=0xffffffff
    def f():
        nonlocal a
        a=(a+0x6D2B79F5)&0xffffffff
        t=a
        t=((t^(t>>15))*(t|1))&0xffffffff
        t^=(t+(((t^(t>>7))*(t|61))&0xffffffff))&0xffffffff
        return ((t^(t>>14))&0xffffffff)/4294967296
    return f
DBL_CYCLE=["D20","D16","D8","D18","D10","D12","D4","D14","D6","D2"]
# Bob's 27 erwartetes Ueberleben (deterministisch: Erwartungswert-Rechnung, keine Simulation)
def bobs_expect(p,dbls):
    s=27.0; rounds=0
    for d in dbls:
        s+=2*d*(3*p)-2*d*(1-p)**3
        if s<=0: break
        rounds+=1
    return s,rounds
def P(metric,op,s1,s2,s3):
    if op==">=": s2=max(s2,s1+1); s3=max(s3,s2+1)
    else: s2=min(s2,s1-1); s3=min(s3,s2-1)
    return {"metric":metric,"op":op,"stars":[s1,s2,s3]}
def gen(n,boss_stage=False,kind=None):
    a=A(n); blk=(n-1)//10; pos=(n-1)%10 if kind is None else kind
    if pos==0:
        k=[1,3,5][blk%3]; f={1:1.0,3:0.95,5:0.92}[k]
        s1=r(k*a*f); m=(1.2,1.4) if k==1 else (1.12,1.25)
        return dict(type="score_total",title=f"{s1} Punkte mit {k*3} Darts",
          desc=(f"Eine Aufnahme (3 Darts) auf die 20: mind. {s1} Punkte." if k==1 else f"Wirf {k} Aufnahmen auf die 20. Zusammen mind. {s1} Punkte."),
          params={"visits":k,"input":"visit"},pass_=P("sum",">=",s1,r(s1*m[0]),r(s1*m[1])))
    if pos==1:
        tgt=["20","19","20","18"][blk%4]; darts=9
        s1=max(1,r(darts*a*0.0142*0.9))
        return dict(type="target_hits",title=f"{s1} Marks auf die {tgt}",
          desc=f"9 Darts auf die {tgt}. Single=1, Double=2, Triple=3 Marks. Nebensegmente zählen nicht.",
          params={"target":tgt,"darts":darts,"scoring":"marks","input":"hit_sdt"},pass_=P("marks",">=",s1,s1+2,s1+4))
    if pos==2:
        p=pD(a)
        if blk%2==0:
            s1=max(1,r(30*p*0.85))
            return dict(type="doubles_atc",title=f"Doppel-Runde: {s1} Doppel",
              desc=f"Doppel der Reihe nach ab D1. Pro Treffer zum nächsten. 30 Darts, schaffe mind. D{s1}.",
              params={"darts":30,"sequence":[f"D{i}" for i in range(1,21)]+["BULL"],"input":"hit_miss"},
              pass_=P("progress",">=",s1,s1+2,s1+4))
        d=DBL_CYCLE[(blk//2)%len(DBL_CYCLE)]; s1=max(1,r(15*p*0.9))
        return dict(type="double_hits",title=f"{s1}x {d} in 15 Darts",
          desc=f"15 Darts auf {d}. Triff mind. {s1}-mal.",
          params={"target":d,"darts":15,"input":"hit_miss"},pass_=P("hits",">=",s1,s1+1,s1+3))
    if pos==3:
        mn=r(a*0.9); run=min(5,3+blk//8); mv=8 if boss_stage else 10
        return dict(type="score_streak",title=f"{run}x in Folge mind. {mn}",
          desc=f"Bis zu {mv} Aufnahmen. Schaffe {run} Aufnahmen hintereinander mit mind. {mn} Punkten.",
          params={"min":mn,"run":run,"maxVisits":mv,"input":"visit"},pass_=P("longestRun",">=",run,run+1,run+2))
    if pos==4:
        R=max(40,min(150,r(40+(a-26)*2.4))); lo=max(2,r(R*0.6))
        rnd=mulberry32(n*7919); starts=[]
        while len(starts)<3:
            v=lo+int(rnd()*(R-lo+1))
            if v not in BOGEY and v not in starts and v>=2: starts.append(v)
        de=6 if n>150 else 9
        if boss_stage: starts=starts[:1]
        need=1
        return dict(type="checkout",title=f"Checkout bis {R}",
          desc=f"Checke {', '.join(map(str,starts))} (Double-Out). Je {de} Darts pro Zahl.",
          params={"starts":starts,"dartsEach":de,"input":"dart"},
          pass_=P("checkouts",">=",1,min(2,len(starts)) if len(starts)>1 else 1,len(starts)))
    if pos==5:
        k=8; mn=r(a*0.8)
        return dict(type="konstanz_count",title=f"Konstanz: {k} Aufnahmen ≥ {mn}",
          desc=f"8 Aufnahmen. Mind. 5 davon mit {mn}+ Punkten.",
          params={"visits":k,"min":mn,"input":"visit"},pass_=P("countAtLeast",">=",5,6,7))
    if pos==6:
        v=blk%3; darts=12
        if v==0:
            s1=max(1,r(darts*pB(a)*1.25*0.85))
            return dict(type="target_hits",title=f"Bull: {s1} Mark{'s' if s1>1 else ''}",
              desc="12 Darts aufs Bull. 25=1 Mark, Bull=2 Marks.",
              params={"target":"BULL","darts":darts,"scoring":"marks","input":"hit_bull"},pass_=P("marks",">=",s1,s1+2,s1+4))
        tg=["T20","T19"][v-1]; s1=max(1,r(darts*pT(a)*0.85))
        return dict(type="target_hits",title=f"{s1}x {tg} in 12 Darts",
          desc=f"12 Darts auf {tg}. Nur Triple zählt.",
          params={"target":tg,"darts":darts,"scoring":"hits","input":"hit_miss"},pass_=P("hits",">=",s1,s1+1,s1+2))
    if pos==7:
        start=170 if a<35 else (301 if a<50 else 501)
        md=3*math.ceil(((start-40)/(a/3)+1/pD(a)+3)/3)
        return dict(type="leg",title=f"{start} in {md} Darts",
          desc=f"Spiel {start} Double-Out. Fertig in max. {md} Darts.",
          params={"start":start,"maxDarts":md,"doubleOut":True,"input":"visit"},pass_=P("darts","<=",md,md-3,md-6))
    if pos==8:
        part=blk%2 if a>=45 else 0; dbls=list(range(1,11)) if part==0 else list(range(11,21))
        p=pD(a); start_note=""
        s,rounds=bobs_expect(p,dbls)
        seq=[f"D{d}" for d in dbls]
        if rounds<len(dbls):
            L_=len(dbls); s1=min(max(2,rounds),L_-2)
            return dict(type="bobs27",title=f"Bob's 27 ({seq[0]}–{seq[-1]}): {s1} Runden",
              desc=f"Start 27. Je 3 Darts pro Doppel: Treffer +Doppelwert, kein Treffer −Doppelwert. Überlebe {s1} Runden.",
              params={"doubles":seq,"start":27,"input":"hits_per_round"},pass_=P("roundsSurvived",">=",s1,min(L_-1,s1+2),L_))
        s1=max(1,r5(s*0.8))
        return dict(type="bobs27",title=f"Bob's 27 ({seq[0]}–{seq[-1]}): {s1} Punkte",
          desc=f"Start 27. Je 3 Darts pro Doppel. Überleben und mind. {s1} Punkte am Ende.",
          params={"doubles":seq,"start":27,"input":"hits_per_round"},pass_=P("endScore",">=",s1,max(s1+5,r5(s1*1.3)),max(s1+10,r5(s1*1.6))))
def level(n):
    if n%10==0:
        a=A(n)
        if n%50==0: kinds=[7,4,3]; title=f"Meilenstein-Boss {n//50}"
        else: kinds=[0,4,3]; title=f"Boss {n//10}"
        stages=[]
        for k in kinds:
            g=gen(n,True,k)
            if k==0:  # 3 Aufnahmen, Faktor 1.0
                s1=r(3*a); g=dict(type="score_total",title=f"{s1} Punkte mit 9 Darts",desc=f"3 Aufnahmen, zusammen mind. {s1}.",params={"visits":3,"input":"visit"},pass_=P("sum",">=",s1,r(s1*1.12),r(s1*1.25)))
            if k==4: g["pass_"]={"metric":"checkouts","op":">=","stars":[1,1,1]}
            stages.append({"type":g["type"],"title":g["title"],"params":g["params"],"pass":g["pass_"]})
        return {"n":n,"type":"boss","title":title,"desc":"Alle Stufen am Stück bestehen. Sterne = schwächste Stufe.","params":{"stages":stages},"pass":{"metric":"allStages","op":"min_stars","stars":[1,2,3]}}
    g=gen(n)
    return {"n":n,"type":g["type"],"title":g["title"],"desc":g["desc"],"params":g["params"],"pass":g["pass_"]}
L=[level(n) for n in range(1,301)]
json.dump(L,open("levels.json","w"),ensure_ascii=False,separators=(",",":"))
json.dump(L[:30],open("levels_first30.json","w"),ensure_ascii=False,indent=None,separators=(",",":"))
for l in L[:30]+L[45:50]+L[145:150]+L[290:300]: print(l["n"],l["type"],l["title"])
