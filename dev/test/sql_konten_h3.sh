#!/bin/bash
# Prüft dev/supabase/konten_h3.sql (Phase H3: Freund mit Konto) gegen ein lokales PostgreSQL: Reihenfolge, Rechte, Code, Limits, Freigabe,
# Angebot (Prüfung, Ersetzen, Zurücknehmen, Annehmen), Fremdzugriff, Gleichzeitigkeit, Aufräumen, Löschen, zweiter Lauf.
# Aufruf: dev/test/sql_konten_h3.sh   (ohne PostgreSQL: SKIP, Exitcode 0)
set -u
FIX=$(cd "$(dirname "$0")" && pwd)/fixtures/h3_payloads.json
source "$(dirname "$0")/pg_env.sh"
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b; C=00000000-0000-0000-0000-00000000000c; X=00000000-0000-0000-0000-00000000000d
U=supabase_admin q -c "insert into auth.users values ('$C','c@example.com'),('$X','d@example.com')"
au() { as authenticated "$@"; }
j() { python3 -c 'import json,sys; v=json.loads(sys.argv[1])
for k in sys.argv[2:]: v=v[int(k)] if isinstance(v,list) else v.get(k)
print(v if isinstance(v,str) else json.dumps(v))' "$@" 2>&1; }
r=$(q -f konten_h3.sql); has "Ohne konten.sql: verständlicher Hinweis" "$r" 'zuerst dev/supabase/konten.sql'
q -f konten.sql >/dev/null
r=$(q -f konten_h3.sql | grep -v NOTICE); eq "SQL läuft durch" "$r" ""
au $A "select public.save_state(0,'{\"v\":1,\"s\":{\"a\":1}}')" >/dev/null; au $B "select public.save_state(0,'{\"v\":1,\"s\":{\"b\":1}}')" >/dev/null

# ---------- Benutzername nötig ----------
eq "Ohne Benutzername kein Code" "$(au $A "select public.friend_code()")" '{"ok": false, "reason": "noname"}'
for u in "$A Gastgeber" "$B Freund_1" "$C Dritte"; do set -- $u; au $1 "select public.set_username('$2')" >/dev/null; done
eq "Ohne Benutzername kein Beitritt" "$(au $X "select public.friend_join('12345678')")" '{"ok": false, "reason": "noname"}'
au $X "select public.set_username('Vierter')" >/dev/null

# ---------- Code ----------
c1=$(au $A "select public.friend_code()"); code1=$(j "$c1" code)
ok "Code: 8 Ziffern, 10 Minuten" "$([[ $code1 =~ ^[0-9]{8}$ ]] && [ "$(j "$c1" ttl)" = 600 ] && echo 1)" "$c1"
c2=$(au $A "select public.friend_code()"); code=$(j "$c2" code); cid=$(j "$c2" id)
eq "Neuer Code: der alte gilt nicht mehr" "$(au $B "select public.friend_check('$code1')")" '{"ok": false, "reason": "code"}'
eq "Je Gastgeber nur ein offener Code" "$(q -c "select count(*) from oche_private.fr_codes")" 1
eq "Warten: offen" "$(au $A "select public.friend_poll('$cid')")" '{"ok": true, "state": "open"}'
eq "Warten: Fremde erfahren nichts" "$(au $C "select public.friend_poll('$cid')")" '{"ok": true, "state": "gone"}'
eq "Prüfen zeigt nur den Benutzernamen" "$(au $B "select public.friend_check('$code')")" '{"ok": true, "host": "Gastgeber"}'
eq "Eigener Code geht nicht" "$(au $A "select public.friend_join('$code')")" '{"ok": false, "reason": "self"}'
for x in "" 1234567 123456789 '1234567a' "' or 1=1 --" '１２３４５６７８'; do eq "Unsinniger Code: „$x“" "$(au $C "select public.friend_check(\$q\$$x\$q\$)")" '{"ok": false, "reason": "code"}'; done
eq "Code null" "$(au $C "select public.friend_check(null)")" '{"ok": false, "reason": "code"}'
g=$(au $B "select public.friend_join('$code')"); gid=$(j "$g" g)
ok "Beitritt: Freigabe für 12 Stunden" "$(python3 -c 'import json,sys; g=json.loads(sys.argv[1]); print(int(g["ok"] and g["host"]=="Gastgeber" and g["until"]-g["now"]==43200000))' "$g")" "$g"
eq "Code nur einmal verwendbar" "$(au $C "select public.friend_join('$code')")" '{"ok": false, "reason": "code"}'
p=$(au $A "select public.friend_poll('$cid')"); eq "Gastgeber sieht Beitritt und Benutzername" "$(j "$p" state) $(j "$p" name) $(j "$p" g)" "joined Freund_1 $gid"
ok "Gastgeber erfährt weder E-Mail noch Konto-ID" "$(echo "$p$g" | grep -q "@\|$B\|$A" || echo 1)" "$p"
q -c "insert into oche_private.fr_codes(host,code,expires_at) values ('$X','11112222',now()-interval '1 second')"
eq "Abgelaufener Code" "$(au $B "select public.friend_join('11112222')")" '{"ok": false, "reason": "code"}'
q -c "delete from oche_private.fr_tries"
for i in 1 2 3 4 5 6 7 8 9 10; do au $C "select public.friend_check('00000000')" >/dev/null; done
cx=$(j "$(au $X "select public.friend_code()")" code)
eq "Nach 10 falschen Versuchen: gesperrt, auch mit richtigem Code" "$(au $C "select public.friend_join('$cx')")" '{"ok": false, "reason": "rate"}'
eq "Sperre gilt nur für diesen Nutzer" "$(au $B "select public.friend_check('$cx')")" '{"ok": true, "host": "Vierter"}'
q -c "update oche_private.fr_tries set since = now() - interval '16 minutes'"
eq "Nach 15 Minuten geht es wieder" "$(au $C "select public.friend_check('$cx')")" '{"ok": true, "host": "Vierter"}'
q -c "delete from oche_private.fr_tries"; for i in $(seq 25); do au $C "select public.friend_check('00000001')" > "t$i" & done; wait $(jobs -p)
eq "25 Versuche gleichzeitig: genau 10 geprüft" "$(cat t? t?? | grep -c '"code"')" 10
for i in $(seq 31); do r=$(au $X "select public.friend_code()"); done; eq "Höchstens 30 Codes je Stunde" "$r" '{"ok": false, "reason": "rate"}'
q -c "delete from oche_private.fr_tries"
cx=$(j "$(au $X "select public.friend_code()")" code)
for i in 1 2 3 4 5 6; do u=$([ $((i%3)) = 0 ] && echo $A || { [ $((i%3)) = 1 ] && echo $B || echo $C; }); au $u "select public.friend_join('$cx')" > "jn$i" & done; wait $(jobs -p)
eq "Sechs Beitritte gleichzeitig: genau einer" "$(cat jn? | grep -c '"ok": true')" 1
eq "… und genau eine Freigabe" "$(q -c "select count(*) from oche_private.fr_grants where host='$X'")" 1

# ---------- Angebot ----------
now=$(q -c "select (extract(epoch from now())*1000)::bigint")
O1=10000000-0000-4000-8000-000000000001
good='{"v":1,"m":"mp","t":"501 · 2 Spieler","f":"First to 1","r":"","st":501,"val":null,"w":[1],"me":1,"pl":[{"nm":"Gastgeber","k":"host","l":0,"s":0},{"nm":"Freund_1","k":"me","l":1,"s":0}],"d":9,"sv":[[180,3,501,0,["T20","T20","T20"]],[180,3,321,0],[141,3,141,0]],"ln":[3],"dbl":[["D12",1]],"co":[1,1,1,0],"fin":[141],"q":{}}'
party='{"v":1,"m":"cricket","t":"Cricket","f":"","r":"12 Punkte","val":2.1,"w":[],"me":0,"pl":[{"nm":"Freund_1","k":"me"},{"nm":"Gastgeber","k":"host"},{"nm":"Bot · Liga","k":"bot","a":60}],"d":30,"sv":[],"ln":[],"dbl":[],"co":[0,0,0,0],"fin":[],"q":{"cr_n":1,"cr_d":30}}'
off() { au "$1" "select public.friend_offer('$2','$3',$4,$5,\$j\$$6\$j\$::jsonb)"; }
eq "Angebot hinterlegen" "$(off $A $O1 $gid 1 $now "$good")" '{"ok": true}'
eq "Noch einmal gesendet: nur einmal da" "$(off $A $O1 $gid 1 $now "$good")" '{"ok": true, "again": true}'
eq "Party-Spiel" "$(off $A 10000000-0000-4000-8000-000000000002 $gid 1 $now "$party")" '{"ok": true}'
eq "Freund sieht beide" "$(j "$(au $B "select public.friend_sync()")" n)" 2
eq "Gastgeber und Dritte sehen keine Angebote" "$(j "$(au $A "select public.friend_sync()")" n)$(j "$(au $C "select public.friend_sync()")" n)" 00
s=$(au $B "select public.friend_sync()"); ok "Liste: Name des Gastgebers, keine IDs oder E-Mails" "$([ "$(j "$s" offers 0 host)" = Gastgeber ] && ! echo "$s" | grep -q "@\|$A\|$B" && echo 1)" "$s"
eq "Freigaben: beim Freund eingehend, beim Gastgeber ausgehend" "$(j "$s" in 0 host)/$(j "$(au $A "select public.friend_sync()")" out 0 name)" "Gastgeber/Freund_1"

# ---------- Fremdzugriff ----------
eq "Fremder nutzt die Freigabe eines anderen" "$(off $C 10000000-0000-4000-8000-000000000003 $gid 1 $now "$good")" '{"ok": false, "reason": "expired"}'
eq "Der Freund selbst kann nichts als Gastgeber anlegen" "$(off $B 10000000-0000-4000-8000-000000000003 $gid 1 $now "$good")" '{"ok": false, "reason": "expired"}'
gx=$(q -c "insert into oche_private.fr_grants(code_id,host,friend,until) values (gen_random_uuid(),'$C','$B',now()+interval '1 hour') returning id")
eq "Fremdes Angebot überschreiben" "$(off $C $O1 $gx 5 $now "$good")" '{"ok": false, "reason": "bad"}'
eq "Fremder nimmt an" "$(au $C "select public.friend_answer('$O1',1,true)")" '{"ok": false, "reason": "gone"}'
eq "Gastgeber nimmt selbst an" "$(au $A "select public.friend_answer('$O1',1,true)")" '{"ok": false, "reason": "gone"}'
au $X "select public.friend_end('$gid')" >/dev/null; eq "Fremder beendet Freigabe: ohne Wirkung" "$(q -c "select revoked from oche_private.fr_grants where id='$gid'")" f
for t in fr_codes fr_grants fr_offers fr_tries; do for a in "select * from" "delete from"; do has "Angemeldet verboten: $a $t" "$(au $A "$a oche_private.$t")" 'permission denied'; done; done
for f in "fr_limit('$A','try',1,'1 hour')" "fr_clean()" "fr_name('$A')" "fr_valid('{}')" "fr_me()"; do has "Interne Funktion verboten: $f" "$(au $A "select oche_private.$f")" 'permission denied'; done
for f in "friend_code()" "friend_poll('$cid')" "friend_check('$code')" "friend_join('$code')" "friend_offer('$O1','$gid',1,1,'{}')" "friend_sync()" "friend_answer('$O1',1,true)" "friend_end('$gid')"; do
  has "Ohne Anmeldung verboten: $f" "$(as anon '' "select public.$f")" 'permission denied'; has "… auch direkt" "$(as anon '' "select oche_private.$f")" 'permission denied'; has "Token ohne Nutzer: $f" "$(au '' "select public.$f")" 'not signed in'; done
eq "Spielstände unberührt" "$(q -c "select string_agg(data::text || version, '|' order by user_id) from public.game_states")" '{"s": {"a": 1}, "v": 1}1|{"s": {"b": 1}, "v": 1}1'

# ---------- Manipulierte Angebote ----------
bad() { local d; d=$(python3 -c 'import json,sys
p=json.loads(sys.argv[1]); exec(sys.argv[2]); print(json.dumps(p))' "$2" "$3"); eq "Abgelehnt: $1" "$(off $A 10000000-0000-4000-8000-0000000000ff $gid 1 $now "$d")" '{"ok": false, "reason": "bad"}'; }
bad "kein Objekt" "$good" 'p=[1]'; bad "leeres Objekt" "$good" 'p={}'; bad "fremdes Feld" "$good" 'p["xp"]=5000'; bad "andere Version" "$good" 'p["v"]=2'; bad "unbekanntes Spiel" "$good" 'p["m"]="level"'
bad "Spiel als Zahl" "$good" 'p["m"]=5'; bad "HTML im Titel" "$good" 'p["t"]="<img src=x>"'; bad "Zeilenumbruch im Titel" "$good" 'p["t"]="a\nb"'; bad "zu langer Name" "$good" 'p["pl"][0]["nm"]="x"*21'; bad "Name fehlt" "$good" 'del p["pl"][0]["nm"]'
bad "Mitspieler mit Zusatzfeld" "$good" 'p["pl"][0]["avg"]=50'; bad "nur ein Spieler" "$good" 'p["pl"]=p["pl"][1:]'; bad "9 Spieler" "$good" 'p["pl"]+=[{"nm":"a","k":"guest"}]*7'; bad "zweimal ich" "$good" 'p["pl"][0]["k"]="me"'; bad "kein Gastgeber" "$good" 'p["pl"][0]["k"]="guest"'
bad "ich zeigt auf anderen" "$good" 'p["me"]=0'; bad "ich außerhalb" "$good" 'p["me"]=7'; bad "ich als Bruch" "$good" 'p["me"]=0.5'; bad "X01 ohne Sieger" "$good" 'p["w"]=[]'; bad "Sieger außerhalb" "$good" 'p["w"]=[9]'; bad "Aufnahme 181" "$good" 'p["sv"][0][0]=181'
bad "Aufnahme negativ" "$good" 'p["sv"][0][0]=-1'; bad "Aufnahme mit Bruch" "$good" 'p["sv"][0][0]=60.5'; bad "180 mit 2 Darts" "$good" 'p["sv"][0][1]=2'; bad "0 Darts" "$good" 'p["sv"][0]=[0,0,501,0]'; bad "mehr als der Rest" "$good" 'p["sv"][2][2]=100'
bad "überworfen mit Punkten" "$good" 'p["sv"][0][3]=1'; bad "Aufnahme als Text" "$good" 'p["sv"][0]="180"'; bad "falsches Dart-Feld" "$good" 'p["sv"][0][4]=["T21"]'; bad "Dart-Feld als Zahl" "$good" 'p["sv"][0][4]=[20]'; bad "2001 Aufnahmen" "$good" 'p["sv"]=[[0,3,501,0]]*2001'
bad "falsches Doppel" "$good" 'p["dbl"]=[["D21",1]]'; bad "Doppel-Treffer 2" "$good" 'p["dbl"]=[["D20",2]]'; bad "Doppel als Zahl" "$good" 'p["dbl"]=[5]'; bad "mehr Doppel-Darts als Darts" "$good" 'p["dbl"]=[["D20",1]]*10'; bad "Startzahl 100" "$good" 'p["st"]=100'; bad "Startzahl fehlt" "$good" 'del p["st"]'
bad "co zu kurz" "$good" 'p["co"]=[1]'; bad "co negativ" "$good" 'p["co"][0]=-1'; bad "Finish 200" "$good" 'p["fin"]=[200]'; bad "Darts negativ" "$good" 'p["d"]=-1'; bad "Darts riesig" "$good" 'p["d"]=10**30'; bad "Zähler als Text" "$good" 'p["q"]={"a":"1"}'
bad "Zähler negativ" "$good" 'p["q"]={"a":-1}'; bad "Zähler mit falschem Namen" "$good" 'p["q"]={"__Proto__":1}'; bad "401 Zähler" "$good" 'p["q"]={"k%d"%i:1 for i in range(401)}'; bad "Rekord vom Gastgeber" "$good" 'p["rk"]="bobs27"'; bad "Listen fehlen" "$good" 'del p["sv"]'; bad "Liste als Objekt" "$good" 'p["dbl"]={}'
bad "Party-Spiel mit X01-Aufnahmen" "$party" 'p["sv"]=[[180,3,None,0]]'; bad "Party-Spiel mit Doppelquote" "$party" 'p["dbl"]=[["D20",1]]'; bad "Party-Spiel mit Checkouts" "$party" 'p["co"]=[1,1,1,0]'; bad "Party-Spiel mit Finish" "$party" 'p["fin"]=[170]'
bad "Bot mit Ø 500" "$party" 'p["pl"][2]["a"]=500'; bad "Ergebnis als Text" "$party" 'p["val"]="5"'; bad "Ergebnis fehlt" "$party" 'del p["val"]'
python3 -c 'import json,sys
p=json.loads(sys.argv[1]); p["sv"]=[[60,3,701,0,["MISS","MISS","MISS"]]]*2000; p["q"]={"k%020d"%i:1000000 for i in range(400)}; p["dbl"]=[["BULL",0]]*5000; p["d"]=6000; d="$j$"+json.dumps(p)+"$j$::jsonb"
open(sys.argv[2],"w").write("select oche_private.fr_valid("+d+");"); open(sys.argv[3],"w").write("begin; set local role authenticated; set local request.jwt.claims = \x27{\"sub\":\""+sys.argv[4]+"\"}\x27; select public.friend_offer(\x2710000000-0000-4000-8000-0000000000ff\x27,\x27"+sys.argv[5]+"\x27,1,"+sys.argv[6]+","+d+"); commit;")' "$good" big1.sql big2.sql $A $gid $now
eq "Über 128 KB: abgelehnt, obwohl sonst gültig" "$(q -f big1.sql) $(U=authenticator q -f big2.sql)" 't {"ok": false, "reason": "bad"}'
eq "Nichts davon gespeichert" "$(q -c "select count(*) from oche_private.fr_offers")" 2
for a in "null,'$gid',1,$now" "'$O1',null,1,$now" "'$O1','$gid',0,$now" "'$O1','$gid',1001,$now" "'$O1','$gid',null,$now" "'$O1','$gid',2,null" "'$O1','$gid',2,-5" "'$O1','$gid',2,9223372036854775807"; do eq "Unsinnige Werte: $a" "$(au $A "select public.friend_offer($a,'{}')")" '{"ok": false, "reason": "bad"}'; done
# Echte Pakete der App (zwei je Spiel, aus phase_h3.js mit DUMP=1): der Server muss sie annehmen
python3 -c 'import json,sys
for d in json.load(open(sys.argv[1])): print("select $j$"+d["m"]+"$j$ || oche_private.fr_valid($j$"+json.dumps(d)+"$j$::jsonb);")' "$FIX" > real.sql
r=$(q -f real.sql); eq "Echte Pakete aller 14 Spiele werden angenommen" "$(echo "$r" | grep -c 'true$') $(echo "$r" | grep -vc 'true$') $(echo "$r" | sort -u | wc -l)" "$(wc -l < real.sql) 0 14"
h=3600000; O3=10000000-0000-4000-8000-000000000013
eq "Vor der Freigabe gespielt" "$(off $A $O3 $gid 1 $((now - h)) "$good")" '{"ok": false, "reason": "expired"}'
eq "In der Zukunft gespielt" "$(off $A $O3 $gid 1 $((now + h)) "$good")" '{"ok": false, "reason": "expired"}'

# ---------- Korrektur, Annehmen, Ablehnen ----------
v2=${good/\"l\":1/\"l\":2}
eq "Korrektur ersetzt das Angebot" "$(off $A $O1 $gid 3 $now "$v2")" '{"ok": true}'
eq "Verspätete ältere Fassung bleibt draußen" "$(off $A $O1 $gid 2 $now "$good")" '{"ok": false, "reason": "old"}'
eq "Alte Fassung annehmen geht nicht" "$(au $B "select public.friend_answer('$O1',1,true)")" '{"ok": false, "reason": "changed"}'
eq "Zurücknehmen" "$(au $A "select public.friend_offer('$O1','$gid',4,$now,null)")" '{"ok": true}'
eq "Zurückgenommen: für den Freund weg" "$(j "$(au $B "select public.friend_sync()")" n) $(au $B "select public.friend_answer('$O1',4,true)")" '1 {"ok": false, "reason": "gone"}'
eq "Alte Fassung kommt nach dem Zurücknehmen nicht wieder" "$(off $A $O1 $gid 3 $now "$good")" '{"ok": false, "reason": "old"}'
eq "Zurücknehmen, bevor das Angebot ankam" "$(au $A "select public.friend_offer('$O3','$gid',2,$now,null)") $(off $A $O3 $gid 1 $now "$good")" '{"ok": true} {"ok": false, "reason": "old"}'
eq "Neu gespielt nach dem Zurücknehmen" "$(off $A $O1 $gid 5 $now "$v2")" '{"ok": true}'
for i in 1 2 3 4 5 6; do au $B "select public.friend_answer('$O1',5,true)" > "an$i" & done; wait $(jobs -p)
eq "Sechsmal gleichzeitig angenommen: überall dasselbe Ergebnis" "$(cat an? | sort -u | wc -l) $(j "$(cat an1)" data pl 1 l) $(j "$(cat an1)" id)" "1 2 $O1"
eq "Nach dem Annehmen: Korrektur abgewiesen" "$(off $A $O1 $gid 6 $now "$good") $(au $A "select public.friend_offer('$O1','$gid',7,$now,null)")" '{"ok": false, "reason": "accepted"} {"ok": false, "reason": "accepted"}'
eq "Nach dem Annehmen ablehnen: Hinweis" "$(au $B "select public.friend_answer('$O1',5,false)")" '{"ok": false, "reason": "accepted"}'
eq "Ablehnen, auch zweimal" "$(au $B "select public.friend_answer('10000000-0000-4000-8000-000000000002',1,false)")$(au $B "select public.friend_answer('10000000-0000-4000-8000-000000000002',1,false)")" '{"ok": true}{"ok": true}'
eq "Abgelehnt: Daten gelöscht, nicht mehr annehmbar, nicht erneut sendbar" "$(q -c "select data is null from oche_private.fr_offers where id='10000000-0000-4000-8000-000000000002'") $(au $B "select public.friend_answer('10000000-0000-4000-8000-000000000002',1,true)") $(off $A 10000000-0000-4000-8000-000000000002 $gid 2 $now "$party")" 't {"ok": false, "reason": "gone"} {"ok": false, "reason": "declined"}'
q -c "delete from oche_private.fr_offers"; O4=10000000-0000-4000-8000-000000000004; off $A $O4 $gid 1 $now "$good" >/dev/null
for i in 1 2 3 4; do au $B "select public.friend_answer('$O4',1,true)" > "x$i" & off $A $O4 $gid $((i+1)) $now "$v2" > "y$i" & done; wait $(jobs -p)
eq "Annehmen und Korrigieren gleichzeitig: Server und Freund haben dieselbe Fassung" "$(python3 -c 'import json,sys
db=json.loads(sys.argv[1]); a=[json.loads(x) for x in sys.argv[2:]]; ok=[x for x in a if x["ok"]]
print(all(x["reason"]=="changed" for x in a if not x["ok"]) and (db["state"]=="accepted")==bool(ok) and all(x["data"]==db["data"] and x["rev"]==db["rev"] for x in ok))' "$(q -c "select to_jsonb(o) from oche_private.fr_offers o where id='$O4'")" "$(cat x1)" "$(cat x2)" "$(cat x3)" "$(cat x4)")" True

# ---------- Limits, Ablauf, Ende der Freigabe ----------
q -c "delete from oche_private.fr_offers; insert into oche_private.fr_offers(id,grant_id,host,friend,rev,state,played_at,expires_at,data) select gen_random_uuid(),'$gid','$A','$B',1,'open',now(),now()+interval '1 day','{}' from generate_series(1,60)"
eq "Höchstens 60 Angebote je Freigabe" "$(off $A $O4 $gid 1 $now "$good")" '{"ok": false, "reason": "full"}'
eq "Liste: höchstens 10 auf einmal, Anzahl stimmt" "$(python3 -c 'import json,sys; s=json.loads(sys.argv[1]); print(len(s["offers"]), s["n"])' "$(au $B "select public.friend_sync()")")" "10 60"
q -c "delete from oche_private.fr_offers"; off $A $O4 $gid 1 $now "$good" >/dev/null
q -c "update oche_private.fr_grants set created_at = created_at - interval '3 days', until = until - interval '3 days' where id = '$gid'"
eq "Freigabe abgelaufen: neues Match abgewiesen" "$(off $A $O3 $gid 1 $now "$good")" '{"ok": false, "reason": "expired"}'
eq "… damals gespieltes darf nachgesendet werden" "$(off $A $O3 $gid 1 $((now - 72*h + 60000)) "$good")" '{"ok": true}'
eq "Abgelaufene Freigabe steht nicht mehr in der Liste" "$(j "$(au $A "select public.friend_sync()")" out)" "[]"
q -c "update oche_private.fr_grants set created_at = now(), until = now() + interval '12 hours' where id = '$gid'"
eq "Freund beendet die Freigabe" "$(au $B "select public.friend_end('$gid')")" '{"ok": true}'
eq "Danach kein Angebot mehr" "$(off $A 10000000-0000-4000-8000-000000000005 $gid 1 $now "$good")" '{"ok": false, "reason": "revoked"}'
eq "Zurücknehmen geht trotzdem" "$(au $A "select public.friend_offer('$O4','$gid',2,$now,null)")" '{"ok": true}'
eq "Beendete Freigabe: nicht mehr in der Liste, Warten endet" "$(j "$(au $A "select public.friend_sync()")" out) $(j "$(au $A "select public.friend_poll('$cid')")" state)" "[] gone"
q -c "insert into oche_private.fr_grants(code_id,host,friend,until) select gen_random_uuid(),'$A','$C',now()+interval '1 hour' from generate_series(1,30)"; q -c "delete from oche_private.fr_tries"
eq "Höchstens 30 laufende Freigaben je Freund" "$(au $C "select public.friend_join('$(j "$(au $X "select public.friend_code()")" code)')")" '{"ok": false, "reason": "full"}'
q -c "update oche_private.fr_offers set expires_at = now() - interval '1 second'; update oche_private.fr_grants set until = now() - interval '9 days' where host = '$A'; update oche_private.fr_codes set expires_at = now() - interval '1 second'; update oche_private.fr_tries set since = now() - interval '2 days'"
au $X "select public.friend_sync()" >/dev/null
eq "Aufräumen nebenbei: Altes ist weg" "$(q -c "select (select count(*) from oche_private.fr_offers) || ',' || (select count(*) from oche_private.fr_codes) || ',' || (select count(*) from oche_private.fr_tries) || ',' || (select count(*) from oche_private.fr_grants where host='$A')")" "0,0,0,0"

# ---------- QA: Umgehen der Limits, Volllaufen, Sperren ----------
q -c "delete from oche_private.fr_offers; delete from oche_private.fr_grants; delete from oche_private.fr_codes; delete from oche_private.fr_tries"
nu() { q -c "select gen_random_uuid()"; }
cx=$(j "$(au $X "select public.friend_code()")" code); cc=$(j "$(au $C "select public.friend_code()")" code)
for i in $(seq 10); do au $C "select public.friend_check('00000002')" >/dev/null; au $C "select public.friend_check('$([ $((i%2)) = 0 ] && echo $cx || echo $cc)')" >/dev/null; done
eq "Richtige und eigene Codes dazwischen setzen den Zähler nicht zurück" "$(au $C "select public.friend_check('$cx')")" '{"ok": false, "reason": "rate"}'
eq "Gesperrter Versuch über friend_join und die private Funktion" "$(au $C "select public.friend_join('$cx')")$(au $C "select oche_private.friend_join('$cx')")" '{"ok": false, "reason": "rate"}{"ok": false, "reason": "rate"}'
q -c "delete from oche_private.fr_tries"
gb=$(q -c "insert into oche_private.fr_grants(code_id,host,friend,until) values (gen_random_uuid(),'$A','$B',now()+interval '1 hour') returning id"); gc=$(q -c "insert into oche_private.fr_grants(code_id,host,friend,until) values (gen_random_uuid(),'$A','$C',now()+interval '1 hour') returning id")
now=$(q -c "select (extract(epoch from now())*1000)::bigint"); O6=$(nu); off $A $O6 $gb 1 $now "$good" >/dev/null
eq "Kennung eines Angebots für einen anderen Freund wiederverwenden" "$(off $A $O6 $gc 2 $now "$good")$(au $A "select public.friend_offer('$O6','$gc',2,$now,null)")" '{"ok": false, "reason": "bad"}{"ok": false, "reason": "bad"}'
au $B "select public.friend_answer('$O6',1,true)" >/dev/null; eq "Angenommenes unter derselben Kennung neu anbieten" "$(off $A $O6 $gb 9 $now "$good")" '{"ok": false, "reason": "accepted"}'
q -c "insert into oche_private.fr_offers(id,grant_id,host,friend,rev,state,played_at,expires_at) select gen_random_uuid(),'$gb','$A','$B',1,'withdrawn',now(),now()+interval '1 day' from generate_series(1,59)"
eq "Zurücknehmen unbekannter Kennungen füllt die Tabelle nicht" "$(au $A "select public.friend_offer('$(nu)','$gb',1,$now,null)") $(q -c "select count(*) from oche_private.fr_offers where grant_id='$gb'")" '{"ok": false, "reason": "full"} 60'
q -c "delete from oche_private.fr_offers"; O7=$(nu); off $A $O7 $gc 1 $now "$good" >/dev/null
q -c "insert into oche_private.fr_offers(id,host,friend,rev,state,played_at,expires_at,data) select gen_random_uuid(),'$A','$B',1,'accepted',now(),now()+interval '1 day', (select jsonb_agg(gen_random_uuid()) from generate_series(1,2600) where i>0) from generate_series(1,320) i"
ok "Vorbereitung: über 20 MB angenommene Ergebnisse" "$(q -c "select (sum(pg_column_size(data)) > 20971520)::int from oche_private.fr_offers where host='$A'")"
eq "Über 20 MB je Gastgeber: nichts Neues, auch nicht durch Ersetzen" "$(off $A $(nu) $gb 1 $now "$good")$(off $A $O7 $gc 2 $now "$good")" '{"ok": false, "reason": "full"}{"ok": false, "reason": "full"}'
eq "… Zurücknehmen geht weiter, andere Gastgeber sind nicht betroffen" "$(au $A "select public.friend_offer('$O7','$gc',3,$now,null)")$(off $C $(nu) $(q -c "insert into oche_private.fr_grants(code_id,host,friend,until) values (gen_random_uuid(),'$C','$B',now()+interval '1 hour') returning id") 1 $now "$good")" '{"ok": true}{"ok": true}'
q -c "delete from oche_private.fr_offers; insert into oche_private.fr_codes(host,code,expires_at) values ('$B','33334444',now()-interval '1 hour')"
{ echo "begin; select pg_advisory_xact_lock(hashtext('oche.fr_clean'));"; sleep 2; echo "commit;"; } | q >/dev/null & sleep .7
r=$(au $X "set local lock_timeout='300ms'; select public.friend_sync()"); eq "Räumt schon jemand auf: nicht warten, nicht doppelt aufräumen" "$(j "$r" ok) $(q -c "select count(*) from oche_private.fr_codes where code='33334444'")" "true 1"; wait $!
au $X "select public.friend_sync()" >/dev/null; eq "… beim nächsten Aufruf ist es weg" "$(q -c "select count(*) from oche_private.fr_codes where code='33334444'")" 0
E=00000000-0000-0000-0000-00000000000e; U=supabase_admin q -c "insert into auth.users values ('$E','e@example.com')"; au $E "select public.set_username('Fuenfte')" >/dev/null
ge=$(q -c "insert into oche_private.fr_grants(code_id,host,friend,until) values (gen_random_uuid(),'$A','$E',now()+interval '1 hour') returning id")
for i in $(seq 12); do off $A $(nu) $ge 1 $now "$good" >/dev/null & done; au $E "select public.delete_account()" > del.txt & wait $(jobs -p)
[ "$(cat del.txt)" = '{"ok": true}' ] || au $E "select public.delete_account()" >/dev/null   # die Datenbank darf einen der beiden abbrechen
eq "Freund löscht das Konto, während Angebote ankommen: nichts bleibt übrig" "$(q -c "select (select count(*) from oche_private.fr_offers where friend='$E')||','||(select count(*) from oche_private.fr_grants where friend='$E')||','||(select count(*) from auth.users where id='$E')")" "0,0,0"
q -c "delete from oche_private.fr_offers; delete from oche_private.fr_grants; delete from oche_private.fr_codes; delete from oche_private.fr_tries"

# ---------- Aufbau, zweiter Lauf, Löschen ----------
eq "RLS an allen Tabellen beider Schemas" "$(q -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','oche_private') and relkind='r' and not relrowsecurity")" 0
eq "Fester search_path an allen Funktionen" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private') and not coalesce('search_path=\"\"' = any(proconfig), false)")" 0
eq "Keine security-definer-Funktion in public" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosecdef")" 0
eq "Data API: nur die 11 gewollten Funktionen" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and has_function_privilege('authenticated', p.oid, 'execute')") $(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private') and has_function_privilege('anon', p.oid, 'execute')")" "11 0"
q -c "delete from oche_private.fr_tries"; cq=$(au $A "select public.friend_code()"); gq=$(j "$(au $B "select public.friend_join('$(j "$cq" code)')")" g); now=$(q -c "select (extract(epoch from now())*1000)::bigint"); off $A $O1 $gq 1 $now "$good" >/dev/null; au $A "select public.friend_code()" >/dev/null
r=$(q -f konten_h3.sql | grep -v NOTICE); eq "SQL ein zweites Mal: ohne Fehler" "$r" ""
eq "Zweiter Lauf: Daten noch da" "$(q -c "select (select count(*) from oche_private.fr_offers)||','||(select count(*) from oche_private.fr_grants where id='$gq')||','||(select count(*) from public.game_states)||','||(select count(*) from public.profiles)")" "1,1,2,4"
q -f konten.sql >/dev/null; has "konten.sql danach erneut: Funktionen sind zu (nicht offen)" "$(au $A "select public.friend_sync()")" 'permission denied'
q -f konten_h3.sql >/dev/null; eq "… und nach konten_h3.sql wieder da" "$(j "$(au $B "select public.friend_sync()")" n)" 1
au $A "select public.delete_account()" >/dev/null
eq "Gastgeber löscht Konto: alles weg" "$(q -c "select (select count(*) from oche_private.fr_offers where host='$A')||','||(select count(*) from oche_private.fr_grants where host='$A')||','||(select count(*) from oche_private.fr_codes where host='$A')||','||(select count(*) from oche_private.fr_tries where user_id='$A')")" "0,0,0,0"
eq "Freund löscht Konto: alles weg" "$(au $B "select public.delete_account()") $(q -c "select count(*) from oche_private.fr_grants where friend='$B'")" '{"ok": true} 0'
has "Alter Token nach dem Löschen: nichts anlegen" "$(au $B "select public.friend_check('12345678')")" 'noname'
echo "$n Prüfungen, $([ $fail = 0 ] && echo 'alle bestanden' || echo 'MIT FEHLERN')"
exit $fail
