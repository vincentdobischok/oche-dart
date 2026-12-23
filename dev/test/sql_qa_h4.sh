#!/bin/bash
# QA zu konten_h4.sql (ergänzt sql_konten_h4.sh): Rechte wie im echten Supabase-Projekt (auth.* gehört einer anderen Rolle, RLS an), Bestand mit Daten,
# andere Reihenfolge der Skripte, alte App-Aufrufe, genaue Datumsgrenzen beim Aufräumen, Abbruch ohne halben Zustand, gleichzeitige Zugriffe.
# Aufruf: dev/test/sql_qa_h4.sh   (ohne PostgreSQL: SKIP, Exitcode 0)
set -u
FIX=$(cd "$(dirname "$0")" && pwd)/fixtures/h3_payloads.json
source "$(dirname "$0")/pg_env.sh"
P=00000000-0000-0000-0000-0000000000
A=${P}0a; B=${P}0b; N=${P}0d
au() { as authenticated "$@"; }
adm() { U=supabase_admin q "$@"; }
j() { python3 -c 'import json,sys; v=json.loads(sys.argv[1])
for k in sys.argv[2:]: v=v[int(k)] if isinstance(v,list) else v.get(k)
print(v if isinstance(v,str) else json.dumps(v))' "$@" 2>&1; }

# ---------- auth wie bei Supabase: eigener Besitzer, RLS an, die Rolle postgres hat nur einzelne Rechte ----------
adm <<S >/dev/null || { echo "FAIL Nachbau auth"; exit 1; }
create role supabase_auth_admin login noinherit createrole;
grant usage, create on schema auth to supabase_auth_admin;
alter table auth.users add created_at timestamptz default now(), add updated_at timestamptz, add email_confirmed_at timestamptz default now(), add phone_confirmed_at timestamptz,
  add last_sign_in_at timestamptz default now(), add confirmation_sent_at timestamptz, add recovery_sent_at timestamptz, add encrypted_password text default 'GEHEIM';
alter table auth.sessions add created_at timestamptz default now(), add ip inet default '192.0.2.7', add user_agent text default 'Testgerät';
create table auth.identities (id serial primary key, user_id uuid not null references auth.users(id) on delete cascade, identity_data jsonb);
create table auth.audit_log_entries (id serial primary key, payload json, created_at timestamptz default now(), ip_address text default '');
alter table auth.users owner to supabase_auth_admin; alter table auth.sessions owner to supabase_auth_admin; alter table auth.identities owner to supabase_auth_admin; alter table auth.audit_log_entries owner to supabase_auth_admin;
alter table auth.users enable row level security; alter table auth.sessions enable row level security; alter table auth.identities enable row level security; alter table auth.audit_log_entries enable row level security;
revoke create on schema auth from postgres;
grant select, insert, update, delete, references on auth.users to postgres; grant select, delete on auth.sessions, auth.identities, auth.audit_log_entries to postgres;
insert into auth.identities (user_id, identity_data) values ('$A','{"email":"a@example.com"}');
insert into auth.users (id, email) values ('$N','ohne-namen@example.com');
S

# ---------- Bestand: konten.sql und konten_h3.sql mit Daten, wie bei echten Nutzern ----------
q -f konten.sql >/dev/null; q -f konten_h3.sql >/dev/null
au $A "select public.set_username('Anna_1')" >/dev/null; au $B "select public.set_username('Bernd_1')" >/dev/null
au $A "select public.save_state(0,'{\"v\":1,\"s\":{\"xp\":77}}')" >/dev/null; au $A "select public.save_state(1,'{\"v\":1,\"s\":{\"xp\":78}}')" >/dev/null
code=$(j "$(au $A "select public.friend_code()")" code); g=$(j "$(au $B "select public.friend_join('$code')")" g)
good=$(python3 -c 'import json,sys; print(json.dumps(json.load(open(sys.argv[1]))[0], ensure_ascii=False).replace("\x27","\x27\x27"))' "$FIX")
now=$(q -c "select (extract(epoch from now())*1000)::bigint")
off() { au $A "select public.friend_offer('${P}f$1','$g',1,$now,'$good'::jsonb)"; }
off 1 >/dev/null
snap() { q -c "select md5((select coalesce(string_agg(x::text,'|' order by x::text),'') from public.profiles x)||(select coalesce(string_agg(x::text,'|' order by x::text),'') from public.game_states x)||(select coalesce(string_agg(x::text,'|' order by x::text),'') from oche_private.fr_offers x)||(select coalesce(string_agg(x::text,'|' order by x::text),'') from oche_private.fr_grants x)||(select string_agg(id::text,'|' order by id) from auth.users))"; }
eq "Bestand angelegt (Stand, Name, offenes Match)" "$(q -c "select (select count(*) from public.profiles)||','||(select version from public.game_states)||','||(select count(*) from oche_private.fr_offers)")" "2,2,1"
s0=$(snap)

# Bricht mitten im Skript etwas ab, bleibt alles wie vorher
sed 's/^commit;$/select 1\/0; commit;/' konten_h4.sql > kaputt.sql; def0=$(q -c "select md5(string_agg(pg_get_functiondef(p.oid),'|' order by p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private')")
has "Fehler im Skript: bricht ab" "$(q -f kaputt.sql)" 'division by zero'
eq "… ohne halben Zustand (Funktionen, Tabellen, Daten wie vorher)" "$(q -c "select md5(string_agg(pg_get_functiondef(p.oid),'|' order by p.oid)) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private')") $(q -c "select to_regclass('oche_private.limits') is null") $(snap)" "$def0 t $s0"
# So schickt es der SQL-Editor: alles in einem Aufruf
eq "Auf den Bestand anwenden (als eine Anfrage, wie im SQL-Editor)" "$(q -c "$(cat konten_h4.sql)" | grep -v NOTICE)" ""
eq "… nichts verändert" "$(snap)" "$s0"
eq "… zweiter Lauf: nichts verändert" "$(q -f konten_h4.sql | grep -v NOTICE)$(snap)" "$s0"

# ---------- Aufrufe der alten App (82fedd1) gegen den neuen Server ----------
eq "Alte App: Stand lesen" "$(j "$(au $A "select data from public.game_states where version > 0")" s xp)" 78
eq "Alte App: Stand schreiben, falsche Version, richtige Version" "$(j "$(au $A "select public.save_state(1,'{\"v\":1}')")" version) $(j "$(au $A "select public.save_state(2,'{\"v\":1,\"s\":{\"xp\":79}}')")" version)" "2 3"
eq "Alte App: Name lesen" "$(au $A "select username from public.profiles")" Anna_1
eq "Alte App: wartendes Match annehmen" "$(j "$(au $B "select public.friend_answer('${P}f1',1,true)")" ok)" true
eq "Alte App: neues Match senden, zurücknehmen" "$(j "$(off 2)" ok) $(j "$(au $A "select public.friend_offer('${P}f2','$g',2,$now,null)")" ok)" "true true"
# Der SQL-Name der JSON-Parameter ist der API-Vertrag
eq "Parameternamen unverändert" "$(q -c "select string_agg(p.proname||'('||array_to_string(p.proargnames,',')||')',' ' order by p.proname) from pg_proc p where p.pronamespace='public'::regnamespace and p.proname in ('save_state','set_username','friend_offer')")" 'friend_offer(p_id,p_grant,p_rev,p_at,p_data) save_state(p_expected,p_data) set_username(p_name)'

# ---------- Andere Reihenfolge ----------
s1=$(snap); q -f konten.sql >/dev/null
eq "Nur konten.sql danach erneut: Daten bleiben, Speichern geht" "$(snap) $(j "$(au $A "select public.save_state(3,'{\"v\":1,\"s\":{\"xp\":80}}')")" version)" "$s1 4"
has "… Freunde und Auskunft sind zu, bis die anderen Skripte laufen (steht in konten-setup.md)" "$(au $A "select public.friend_sync()")" 'permission denied'
has "… die App bekommt dafür 403 und fragt einzeln nach" "$(au $A "select public.export_account()")" 'permission denied'
q -f konten_h4.sql >/dev/null; q -f konten_h3.sql >/dev/null; q -f konten_h4.sql >/dev/null
eq "… danach geht alles wieder" "$(j "$(au $A "select public.friend_sync()")" ok) $(j "$(au $A "select public.export_account()")" ok)" "true true"

# ---------- Aufräumen: nur wirklich Unbestätigtes und Altes ----------
u() { adm -c "insert into auth.users (id,email,created_at,email_confirmed_at,last_sign_in_at,updated_at,confirmation_sent_at,recovery_sent_at,phone_confirmed_at) values ('${P}$1','$1@example.com',$2,${3:-null},${4:-null},${5:-null},${6:-null},${7:-null},${8:-null})" >/dev/null; }
D7="now()-interval '7 days'"; ALT="now()-interval '30 days'"
u c1 "$ALT"                                                        # weg: alt, nie bestätigt
u c2 "$D7-interval '1 minute'"                                     # weg: knapp über 7 Tage
u c3 "$D7+interval '1 minute'"                                     # bleibt: knapp unter 7 Tagen
u c4 "$ALT" "$ALT"                                                 # bleibt: bestätigt, nie angemeldet, ohne Namen und Stand
u c5 "$ALT" null "$ALT"                                            # bleibt: war angemeldet
u c6 "$ALT" null null "now()-interval '1 hour'" "now()-interval '1 hour'"   # bleibt: Code gerade noch einmal angefordert
u c7 "$ALT" null null null null "now()-interval '1 hour'"          # bleibt: ebenso (anderer Zeitstempel)
u c8 "$ALT" null null null null null "$ALT"                        # bleibt: Telefon bestätigt
u c9 "$ALT"; adm -c "insert into auth.sessions (user_id) values ('${P}c9')" >/dev/null           # bleibt: hat eine Sitzung
u d1 "$ALT"; adm -c "insert into public.profiles (id,username) values ('${P}d1','Alt_1')" >/dev/null   # bleibt: hat einen Namen
u d2 "$ALT" null null "$D7-interval '1 minute'" "$ALT"             # weg: letzte Anforderung auch alt
adm -c "insert into auth.audit_log_entries (payload) values ('{\"actor_id\":\"${P}c1\",\"actor_username\":\"c1@example.com\"}'),('{\"actor_id\":\"${P}c4\",\"actor_username\":\"c4@example.com\"}')" >/dev/null
au $B "select public.set_username('Bernd_2')" >/dev/null
left=$(q -c "select string_agg(right(id::text,2),',' order by id) from auth.users where id::text like '%0c_' or id::text like '%0d_' or right(id::text,2) ~ '^(c|d)[1-9]$'")
eq "Aufräumen: Grenzen genau, nie ein bestätigtes Konto" "$left" 'c3,c4,c5,c6,c7,c8,c9,d1'
eq "… Bestand ohne Benutzernamen bleibt" "$(q -c "select count(*) from auth.users where id in ('$A','$B','$N')")" 3
eq "… Protokoll der gelöschten Adresse ist weg, andere bleiben" "$(q -c "select string_agg(payload->>'actor_username',',') from auth.audit_log_entries")" 'c4@example.com'
adm -c "insert into auth.users (id,email,created_at,email_confirmed_at,last_sign_in_at) select ('10000000-0000-0000-0000-'||lpad(i::text,12,'0'))::uuid, 'm'||i||'@example.com', $ALT, null, null from generate_series(1,120) i" >/dev/null
for k in 3 4 5; do au $B "select public.set_username('Bernd_$k')" >/dev/null; done
eq "Viele auf einmal: in Portionen" "$(q -c "select count(*) from auth.users where id::text like '1000%'")" 0
u e1 "$ALT"; adm -c "revoke delete on auth.users from postgres" >/dev/null
eq "Darf postgres dort nicht löschen: Name speichern geht trotzdem" "$(au $B "select public.set_username('Bernd_6')")" '{"ok": true}'
adm -c "grant delete on auth.users to postgres; revoke all on auth.audit_log_entries, auth.sessions from postgres" >/dev/null
eq "Darf postgres Protokoll und Sitzungen nicht lesen: Auskunft geht trotzdem" "$(j "$(au $A "select public.export_account()")" sign_ins) $(j "$(au $A "select public.export_account()")" progress version)" '[] 4'
adm -c "grant select, delete on auth.audit_log_entries, auth.sessions to postgres" >/dev/null

# ---------- Gleichzeitig ----------
q -c "delete from oche_private.limits" >/dev/null
run() { U=authenticator q -c "set role authenticated; set request.jwt.claims='{\"sub\":\"$1\"}'" -c "$2"; }
# Zwei Geräte schreiben ununterbrochen, je 60 Runden mit Nachladen: nie gebremst, keine Verklemmung, nichts überschrieben
v0=$(q -c "select version from public.game_states where user_id='$A'")
dev="do \$x\$ declare v int; r jsonb; n int := 0; begin while n < 60 loop select version into v from public.game_states; r := public.save_state(v,'{\"v\":1}'); if (r->>'ok')::boolean then n := n+1; end if; commit; end loop; end \$x\$"
run $A "$dev" > g1 2>&1 & p1=$!; run $A "$dev" > g2 2>&1 & p2=$!; wait $p1 $p2
eq "Zwei Geräte gleichzeitig: keine Bremse, kein Fehler, jede Fassung genau einmal" "$(cat g1 g2)$(q -c "select version from public.game_states where user_id='$A'")" "$((v0+120))"
ok "… Zähler deutlich unter der Grenze" "$(q -c "select (n < 400)::int from oche_private.limits where user_id='$A' and kind='save'")"
# Konto löschen, während andere Geräte speichern und ein Freund Ergebnisse schickt
: > dl; for i in $(seq 1 12); do
  X=20000000-0000-0000-0000-0000000000$(printf %02d $i); adm -c "insert into auth.users (id,email) values ('$X','x$i@example.com')" >/dev/null
  au $X "select public.set_username('Xaver_$i')" >/dev/null; au $X "select public.save_state(0,'{\"v\":1}')" >/dev/null
  w="do \$x\$ declare v int; begin for i in 1..40 loop select coalesce(max(version),0) into v from public.game_states; perform public.save_state(v,'{\"v\":1}'); commit; end loop; end \$x\$"
  run $X "$w" >> dl.w 2>&1 & p1=$!; run $X "$w" >> dl.w 2>&1 & p2=$!; sleep 0.02
  run $X "select public.delete_account()" >> dl 2>&1; wait $p1 $p2
done
eq "Löschen während des Speicherns: immer erfolgreich" "$(sort -u dl)" '{"ok": true}'
eq "… Speichern danach nur „Konto weg“, keine Verklemmung" "$(grep -ci deadlock dl.w dl | cut -d: -f2 | paste -sd+ | bc) $(grep ERROR dl.w | grep -vc 'foreign key')" "0 0"
eq "… keine Reste" "$(q -c "select (select count(*) from auth.users where id::text like '2000%')+(select count(*) from public.game_states where user_id::text like '2000%')+(select count(*) from public.profiles where id::text like '2000%')+(select count(*) from oche_private.limits where user_id::text like '2000%')")" 0

# ---------- Konto löschen restlos (auch identities) ----------
adm -c "insert into auth.audit_log_entries (payload) values ('{\"actor_id\":\"$A\",\"actor_username\":\"a@example.com\"}')" >/dev/null
eq "Konto löschen" "$(au $A "select public.delete_account()")" '{"ok": true}'
left=$(adm -c "select string_agg(format('select count(*) from %s x where x::text like ''%%$A%%'' or x::text like ''%%a@example.com%%''', c.oid::regclass), ' union all ') from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname in ('public','oche_private','auth') and relkind='r'")
eq "… keine Spur in irgendeiner Tabelle" "$(adm -c "select sum(count) from ($left) z")" 0
eq "Freund: eigenes Konto und eigener Name bleiben" "$(au $B "select username from public.profiles")" Bernd_6
echo "$n Prüfungen, $([ $fail = 0 ] && echo 'alle bestanden' || echo 'MIT FEHLERN')"
exit $fail
