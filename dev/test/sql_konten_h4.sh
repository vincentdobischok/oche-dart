#!/bin/bash
# Prüft dev/supabase/konten_h4.sql (Phase H4: Bremsen, Namensregeln, Datenauskunft, restloses Löschen) gegen ein lokales PostgreSQL:
# Reihenfolge, mit und ohne konten_h3.sql, Rechte, Fremdzugriff, Grenzen, Aufräumen, zweiter Lauf.
# Aufruf: dev/test/sql_konten_h4.sh   (ohne PostgreSQL: SKIP, Exitcode 0)
set -u
FIX=$(cd "$(dirname "$0")" && pwd)/fixtures/h3_payloads.json
source "$(dirname "$0")/pg_env.sh"
P=00000000-0000-0000-0000-0000000000
A=${P}0a; B=${P}0b; C=${P}0c
au() { as authenticated "$@"; }
j() { python3 -c 'import json,sys; v=json.loads(sys.argv[1])
for k in sys.argv[2:]: v=v[int(k)] if isinstance(v,list) else v.get(k)
print(v if isinstance(v,str) else json.dumps(v))' "$@" 2>&1; }
# auth.users und auth.audit_log_entries wie im echten Dienst (Spalten, die das Skript anfasst)
U=supabase_admin q <<S >/dev/null
alter table auth.users add created_at timestamptz default now(), add email_confirmed_at timestamptz default now(), add last_sign_in_at timestamptz default now(), add encrypted_password text default 'GEHEIM', add confirmation_token text default 'GEHEIM';
alter table auth.sessions add created_at timestamptz default now(), add ip inet default '192.0.2.7', add user_agent text default 'Testgerät';
create table auth.audit_log_entries (id serial primary key, payload json, created_at timestamptz default now(), ip_address text default '');
grant select, delete on auth.audit_log_entries to postgres;
insert into auth.users (id, email) values ('$C','c@example.com');
S
r=$(q -f konten_h4.sql); has "Ohne konten.sql: verständlicher Hinweis" "$r" 'zuerst dev/supabase/konten.sql'
q -f konten.sql >/dev/null
au $C "select public.set_username('Support_1')" >/dev/null; au $C "select public.set_username('SupportFan')" >/dev/null
r=$(q -f konten_h4.sql | grep -v NOTICE); eq "Ohne konten_h3.sql: läuft durch" "$r" ""
eq "… ohne Freund-Funktion" "$(q -c "select to_regproc('public.friend_offer') is null")" t
eq "… Auskunft ohne Freund-Tabellen" "$(j "$(au $C "select public.export_account()")" friends)" '{}'
q -f konten_h3.sql >/dev/null; r=$(q -f konten_h4.sql | grep -v NOTICE); eq "Nach konten_h3.sql: läuft durch" "$r" ""

# ---------- Spielstand ----------
eq "Speichern wie bisher" "$(j "$(au $A "select public.save_state(0,'{\"v\":1,\"s\":{\"a\":1}}')")" version)" 1
q -c "update oche_private.limits set n=0 where user_id='$A'" >/dev/null
r=$(au $A "do \$x\$ begin for i in 1..300 loop perform public.save_state(i, '{\"v\":1}'); end loop; end \$x\$"); eq "300 Schreibvorgänge am Stück (zwei Geräte im Höchsttakt): erlaubt" "$r" ""
q -c "update oche_private.limits set n=400 where user_id='$A' and kind='save'" >/dev/null
v=$(q -c "select version from public.game_states where user_id='$A'")
r=$(U=authenticator q -v VERBOSITY=verbose -c "begin; set local role authenticated; set local request.jwt.claims='{\"sub\":\"$A\"}'; select public.save_state($v,'{\"v\":2}')"); has "Über der Grenze: Fehler PT429 (wird HTTP 429)" "$r" 'PT429'
eq "… Stand unverändert" "$(q -c "select version||','||(data->>'v') from public.game_states where user_id='$A'")" "$v,1"
eq "Andere Nutzer sind nicht betroffen" "$(j "$(au $B "select public.save_state(0,'{\"v\":1}')")" version)" 1
q -c "update oche_private.limits set since=now()-interval '11 minutes' where user_id='$A' and kind='save'" >/dev/null
eq "Nach 10 Minuten geht es weiter" "$(j "$(au $A "select public.save_state($v,'{\"v\":2}')")" version)" "$((v+1))"
q -c "update oche_private.limits set n=614400 where user_id='$A' and kind='save_kb'" >/dev/null
has "Datenmenge je Stunde begrenzt" "$(au $A "select public.save_state($((v+1)),'{\"v\":3}')")" 'too many'
q -c "delete from oche_private.limits" >/dev/null
au $A "select public.save_state($((v+1)), jsonb_build_object('x', (select string_agg(md5(i::text),'') from generate_series(1,20000) i)))" >/dev/null
ok "Menge wird in KB gezählt" "$(q -c "select (n between 600 and 660)::int from oche_private.limits where user_id='$A' and kind='save_kb'")" "$(q -c "select n from oche_private.limits where kind='save_kb'")"
has "Zu groß bleibt abgelehnt" "$(au $A "select public.save_state($((v+2)), jsonb_build_object('x', repeat('x',1600000)))")" 'violates check'

au $A "select public.save_state($((v+2)),'{\"v\":4}')" >/dev/null; v=$((v+1))

# ---------- Benutzername ----------
q -c "delete from oche_private.limits" >/dev/null
nm() { j "$(au $1 "select public.set_username('$2')")" reason; }
for x in Admin Adm1n admin_3 Oche DartPath dart_path-team 0che-Team OcheSupport oche.app Der_Moderator offizielle TheOche Hitler88 sieg.heil; do eq "Gesperrt: $x" "$(nm $A $x)" reserved; done
q -c "delete from oche_private.limits" >/dev/null
for x in Badminton Wochenende Ignazio Scunthorpe Knoche Oche180 Broche_1 Testfahrer Bullseye_7 Teamplayer Robot; do eq "Erlaubt: $x" "$(au $A "select public.set_username('$x')")" '{"ok": true}'; done
q -c "delete from oche_private.limits" >/dev/null
eq "Vergeben" "$(nm $B robot)" taken
eq "Ungültig" "$(nm $B 'a b')" invalid
eq "Eigener alter Name (heute gesperrt) bleibt, Schreibweise änderbar" "$(q -c "update public.profiles set username='SupportFan' where id='$C'"; au $C "select public.set_username('Supportfan')")" '{"ok": true}'
eq "… für andere gesperrt" "$(nm $B SupportFans)" reserved
q -c "update oche_private.limits set n=20 where user_id='$B' and kind='name'" >/dev/null
eq "Ausprobieren gebremst" "$(nm $B Neuer_Name)" rate
q -c "delete from oche_private.limits" >/dev/null; au $B "select public.set_username('Bernd_1')" >/dev/null

# ---------- Match-Ergebnis ----------
code=$(j "$(au $A "select public.friend_code()")" code); g=$(j "$(au $B "select public.friend_join('$code')")" g)
good=$(python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))[0], ensure_ascii=False).replace("\x27","\x27\x27"))' "$FIX")
now=$(q -c "select (extract(epoch from now())*1000)::bigint")
off() { au $A "select public.friend_offer('${P}f$1','$g',1,$now,'$good'::jsonb)"; }
eq "Ergebnis senden wie bisher" "$(j "$(off 1)" ok)" true
q -c "update oche_private.limits set n=600 where user_id='$A' and kind='offer'" >/dev/null
has "Über 600 je Stunde: gebremst" "$(off 2)" 'too many'
q -c "delete from oche_private.limits" >/dev/null

# ---------- Auskunft ----------
e=$(au $A "select public.export_account()")
eq "Auskunft: E-Mail, Name, Stand" "$(j "$e" account email) $(j "$e" username username) $(j "$e" progress version)" "a@example.com Robot $((v+2))"
eq "Auskunft: Anmeldung mit IP" "$(j "$e" sign_ins 0 ip)" '192.0.2.7'
eq "Auskunft: Freund und Ergebnis" "$(j "$e" friends results 0 with) $(j "$e" friends results 0 role)" 'Bernd_1 host'
eq "Auskunft: keine Geheimnisse, keine fremde Adresse" "$(echo "$e" | grep -cE 'GEHEIM|b@example|c@example')" 0
eq "Auskunft des Freundes: nur seine Sicht" "$(j "$(au $B "select public.export_account()")" friends results 0 role)" friend
has "Auskunft ohne Anmeldung: zu" "$(as anon '' "select public.export_account()")" 'permission denied'
q -c "update oche_private.limits set n=20 where kind='export'" >/dev/null; has "Auskunft gebremst" "$(au $A "select public.export_account()")" 'too many'

# ---------- Aufräumen nie bestätigter Adressen ----------
U=supabase_admin q -c "insert into auth.users (id,email,created_at,email_confirmed_at,last_sign_in_at) values ('${P}e1','alt@example.com',now()-interval '8 days',null,null),('${P}e2','neu@example.com',now()-interval '6 days',null,null),('${P}e3','mitstand@example.com',now()-interval '9 days',null,null),('${P}e4','alt-echt@example.com',now()-interval '900 days',now()-interval '900 days',now()-interval '900 days'); insert into public.game_states (user_id,data) values ('${P}e3','{}')"
au $B "select public.set_username('Bernd_2')" >/dev/null
eq "Nur alte, nie bestätigte, leere Adressen sind weg" "$(q -c "select string_agg(right(id::text,2),',' order by id) from auth.users where id::text like '%e_'")" 'e2,e3,e4'

# ---------- Rechte ----------
eq "RLS an allen Tabellen" "$(q -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','oche_private') and relkind='r' and not relrowsecurity")" 0
eq "Fester search_path an allen Funktionen" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private') and not coalesce('search_path=\"\"' = any(proconfig), false)")" 0
eq "Keine security-definer-Funktion in public" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosecdef")" 0
eq "Data API: genau 12 Funktionen, für Fremde keine" "$(q -c "select count(*) filter (where n.nspname='public' and has_function_privilege('authenticated', p.oid, 'execute'))||' '||count(*) filter (where has_function_privilege('anon', p.oid, 'execute')) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private')")" "12 0"
has "Zähler: kein direkter Zugriff" "$(au $A "select * from oche_private.limits")" 'permission denied'
has "Bremse nicht von außen aufrufbar" "$(au $A "select oche_private.h4_count('$B','save',1,interval '1 hour')")" 'permission denied'
has "Aufräumen nicht von außen aufrufbar" "$(au $A "select oche_private.h4_clean()")" 'permission denied'
has "Ohne Nutzer im Token: abgelehnt" "$(U=authenticator q -c "begin; set local role authenticated; set local request.jwt.claims='{}'; select public.save_state(0,'{}')")" 'not signed in'

# ---------- Zweiter Lauf, frühere Skripte noch einmal ----------
s1=$(q -c "select (select count(*) from public.profiles)||','||(select count(*) from public.game_states)||','||(select count(*) from oche_private.fr_offers)||','||(select count(*) from oche_private.limits)")
r=$(q -f konten_h4.sql | grep -v NOTICE); eq "Zweiter Lauf: ohne Fehler" "$r" ""
eq "… Daten noch da" "$(q -c "select (select count(*) from public.profiles)||','||(select count(*) from public.game_states)||','||(select count(*) from oche_private.fr_offers)||','||(select count(*) from oche_private.limits)")" "$s1"
r=$( { q -f konten.sql; q -f konten_h3.sql; } | grep -v NOTICE); eq "konten.sql und konten_h3.sql danach erneut: ohne Fehler" "$r" ""
ver=$(q -c "select version from public.game_states where user_id='$B'"); eq "… und die App funktioniert auch dann" "$(j "$(au $B "select public.save_state($ver,'{\"v\":1}')")" version)" "$((ver+1))"
q -f konten_h4.sql >/dev/null; q -c "delete from oche_private.limits" >/dev/null

# ---------- Konto löschen ----------
U=supabase_admin q -c "insert into auth.audit_log_entries (payload) values ('{\"actor_id\":\"$A\",\"actor_username\":\"a@example.com\"}'),('{\"actor_id\":\"x\",\"traits\":{\"user_id\":\"$A\"}}'),('{\"actor_id\":\"$B\"}')"
au $A "select public.save_state($((v+2)),'{}')" >/dev/null
eq "Konto löschen" "$(au $A "select public.delete_account()")" '{"ok": true}'
left=$(q -c "select string_agg(format('select count(*) from %s x where x::text like ''%%$A%%'' or x::text like ''%%a@example.com%%''', c.oid::regclass), ' union all ') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','oche_private','auth') and relkind='r'")
eq "Danach in keiner Tabelle eine Spur (Nutzer-ID, E-Mail)" "$(U=supabase_admin q -c "select sum(count) from ($left) z")" 0
eq "Protokoll anderer Nutzer bleibt" "$(U=supabase_admin q -c "select count(*) from auth.audit_log_entries")" 1
has "Alter Token nach dem Löschen: kein neuer Stand" "$(au $A "select public.save_state(0,'{}')")" 'foreign key'
eq "Löschen noch einmal: harmlos" "$(au $A "select public.delete_account()")" '{"ok": true}'
U=supabase_admin q -c "drop table auth.audit_log_entries" >/dev/null
eq "Löschen ohne Protokoll-Tabelle" "$(au $B "select public.delete_account()")" '{"ok": true}'
U=supabase_admin q -c "create table auth.audit_log_entries (id serial primary key, payload json)" >/dev/null
eq "Löschen ohne Recht am Protokoll: Konto trotzdem weg" "$(au $C "select public.delete_account()") $(q -c "select count(*) from auth.users where id='$C'")" '{"ok": true} 0'
echo "$n Prüfungen, $([ $fail = 0 ] && echo 'alle bestanden' || echo 'MIT FEHLERN')"
exit $fail
