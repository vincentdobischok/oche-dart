#!/bin/bash
# Prüft dev/supabase/konten.sql gegen ein lokales PostgreSQL (eigener Cluster im Temp-Ordner): Rechte, RLS, Sperre, Grenzen, Löschen.
# Bildet nach, was Supabase mitbringt: Rollen anon/authenticated, Schema auth, auth.uid() aus request.jwt.claims, großzügige Standardrechte.
# Aufruf: dev/test/sql_konten.sh   (ohne PostgreSQL: SKIP, Exitcode 0)
set -u
SQL="$(cd "$(dirname "$0")/.." && pwd)/supabase/konten.sql"
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)
[ -n "$BIN" ] || { command -v initdb >/dev/null && BIN=$(dirname "$(command -v initdb)"); }
[ -n "$BIN" ] || { echo "SKIP PostgreSQL nicht installiert – SQL nicht geprüft"; exit 0; }
D=$(mktemp -d); cp "$SQL" "$D/konten.sql"; chmod 755 "$D"
AS=""; [ "$(id -u)" = 0 ] && { chown -R postgres "$D"; AS="runuser -u postgres --"; }
cd "$D"
trap '$AS "$BIN/pg_ctl" -D "$D/db" -m immediate stop >/dev/null 2>&1; rm -rf "$D"' EXIT
$AS "$BIN/initdb" -D "$D/db" -U supabase_admin -A trust -E UTF8 --locale=C >/dev/null 2>&1 || { echo "FAIL initdb"; exit 1; }
$AS "$BIN/pg_ctl" -D "$D/db" -w -o "-k $D -c listen_addresses=''" -l "$D/log" start >/dev/null || { echo "FAIL Start"; exit 1; }
q() { $AS psql -X -q -At -v ON_ERROR_STOP=1 -h "$D" -U "${U:-postgres}" -d "${DB:-postgres}" "$@" 2>&1; }
fail=0; n=0
ok() { n=$((n+1)); if [ "$2" = 1 ]; then echo "PASS $1"; else echo "FAIL $1 – ${3:-}"; fail=1; fi; }
eq() { ok "$1" "$([ "$2" = "$3" ] && echo 1)" "erwartet „$3“, bekommen „$2“"; }
has() { ok "$1" "$(echo "$2" | grep -qi -- "$3" && echo 1)" "„$3“ fehlt in „$2“"; }

U=supabase_admin q <<'S' >/dev/null || { echo "FAIL Nachbau"; exit 1; }
create role postgres login createrole createdb bypassrls;
create role anon nologin; create role authenticated nologin; create role authenticator login noinherit;
grant anon, authenticated to authenticator;
create schema auth;
create table auth.users (id uuid primary key, email text);
create table auth.sessions (id serial primary key, user_id uuid not null references auth.users(id) on delete cascade);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claims', true)::json->>'sub', '')::uuid $$;
grant usage on schema auth to postgres, anon, authenticated;
grant select, insert, update, delete, references on auth.users to postgres; grant select on auth.sessions to postgres;
grant all on schema public to postgres; grant usage on schema public to anon, authenticated;
grant create on database postgres to postgres;
-- wie in älteren Projekten: neue Objekte in public sind für alle freigegeben
alter default privileges for role postgres in schema public grant all on tables to anon, authenticated;
alter default privileges for role postgres in schema public grant all on functions to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-00000000000a','a@example.com'),('00000000-0000-0000-0000-00000000000b','b@example.com');
insert into auth.sessions (user_id) values ('00000000-0000-0000-0000-00000000000a');
S
A=00000000-0000-0000-0000-00000000000a; B=00000000-0000-0000-0000-00000000000b
r1=$(q -f konten.sql | grep -v NOTICE); eq "SQL läuft durch" "$r1" ""
# als Nutzer: Rolle und Token-Inhalt wie bei PostgREST setzen
as() { local role=$1 sub=$2; shift 2; U=authenticator q -c "begin; set local role $role; select set_config('request.jwt.claims','{\"sub\":\"$sub\"}',true) where false; set local request.jwt.claims = '{\"sub\":\"$sub\"}'; $*; commit;"; }

eq "Name setzen" "$(as authenticated $A "select public.set_username('Alex_1')")" '{"ok": true}'
eq "Name vergeben (andere Schreibweise)" "$(as authenticated $B "select public.set_username('aLEX_1')")" '{"ok": false, "reason": "taken"}'
eq "Eigenen Namen in anderer Schreibweise" "$(as authenticated $A "select public.set_username('ALEX_1')")" '{"ok": true}'
for x in ab 'a b c' 'aaaaaaaaaaaaaaaaaaaaa' '<b>x</b>' 'müller' '...' "x'';--" $'abc\n'; do eq "Name ungültig: $(printf %q "$x")" "$(as authenticated $B "select public.set_username('$x')")" '{"ok": false, "reason": "invalid"}'; done
for x in admin Oche 'o_c_h_e' Support; do eq "Name gesperrt: $x" "$(as authenticated $B "select public.set_username('$x')")" '{"ok": false, "reason": "reserved"}'; done
eq "Name ändern" "$(as authenticated $A "select public.set_username('Neu.Name-2')")" '{"ok": true}'
eq "Alter Name wieder frei" "$(as authenticated $B "select public.set_username('alex_1')")" '{"ok": true}'

eq "Erster Stand" "$(as authenticated $A "select public.save_state(0,'{\"v\":1,\"s\":{\"x\":1}}')")" '{"ok": true, "version": 1}'
eq "Zweites Anlegen → Konflikt" "$(as authenticated $A "select public.save_state(0,'{}')")" '{"ok": false, "version": 1}'
eq "Richtige Version" "$(as authenticated $A "select public.save_state(1,'{\"v\":1,\"s\":{\"x\":2}}')")" '{"ok": true, "version": 2}'
eq "Veraltete Version → Konflikt" "$(as authenticated $A "select public.save_state(1,'{}')")" '{"ok": false, "version": 2}'
eq "Update ohne Stand → Version 0" "$(as authenticated $B "select public.save_state(5,'{}')")" '{"ok": false, "version": 0}'
eq "Stand nach Konflikt unverändert" "$(as authenticated $A "select data from public.game_states")" '{"s": {"x": 2}, "v": 1}'
has "Zu groß → abgelehnt" "$(as authenticated $A "select public.save_state(2, jsonb_build_object('s', repeat('x', 1600000)))")" 'game_states_size'
eq "900 KB gehen" "$(as authenticated $A "select public.save_state(2, jsonb_build_object('v',1,'s', repeat('x', 921600)))")" '{"ok": true, "version": 3}'
has "Kein Objekt → abgelehnt" "$(as authenticated $A "select public.save_state(3, '[1]')")" 'game_states_size'
as authenticated $B "select public.save_state(0,'{\"v\":1,\"s\":{\"b\":1}}')" >/dev/null

# gleichzeitiges Schreiben auf dieselbe Version: genau einer gewinnt
for i in 1 2 3 4 5 6; do as authenticated $B "select public.save_state(1,'{\"i\":$i}'), pg_sleep(0.1)" > "par$i" & done; wait $(jobs -p)
eq "Sechs gleichzeitig: genau einer gewinnt" "$(cat par* | grep -c '"ok": true')" 1

eq "RLS: A sieht nur eigenen Stand" "$(as authenticated $A "select user_id from public.game_states")" $A
eq "RLS: A sieht nur eigenen Namen" "$(as authenticated $A "select id from public.profiles")" $A
eq "RLS: gezielter Zugriff auf fremden Stand leer" "$(as authenticated $A "select count(*) from public.game_states where user_id='$B'")" 0
for c in "insert into public.game_states(user_id,data) values ('$B','{}')" "update public.game_states set data='{}'" "delete from public.game_states" "truncate public.game_states" \
  "insert into public.profiles(id,username) values ('$B','hacker')" "update public.profiles set username='hacker'" "delete from public.profiles" \
  "select email from auth.users" "delete from auth.users"; do has "Angemeldet verboten: $c" "$(as authenticated $A "$c")" 'permission denied'; done
for c in "select * from public.profiles" "select * from public.game_states" "select public.set_username('anonym1')" "select public.save_state(0,'{}')" "select public.delete_account()" \
  "select oche_private.delete_account()" "insert into public.profiles values ('$B','xxx')"; do has "Ohne Anmeldung verboten: $c" "$(as anon '' "$c")" 'permission denied'; done
has "Token ohne Nutzer: Speichern verboten" "$(as authenticated '' "select public.save_state(0,'{}')")" 'not signed in'
has "Token ohne Nutzer: Löschen verboten" "$(as authenticated '' "select public.delete_account()")" 'not signed in'
eq "RLS an allen Tabellen in public" "$(q -c "select count(*) from pg_class c join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and relkind='r' and not relrowsecurity")" 0
eq "security definer nur mit leerem search_path" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname in ('public','oche_private') and prosecdef and not coalesce('search_path=\"\"' = any(proconfig), false)")" 0
eq "keine security-definer-Funktion in public" "$(q -c "select count(*) from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and prosecdef")" 0

r2=$(q -f konten.sql | grep -v NOTICE); eq "SQL ein zweites Mal: ohne Fehler" "$r2" ""
eq "Zweiter Lauf: Daten noch da" "$(q -c "select (select count(*) from public.profiles)||','||(select count(*) from public.game_states)")" "2,2"
has "Zweiter Lauf: Rechte weiterhin zu" "$(as anon '' "select * from public.game_states")" 'permission denied'

eq "Konto löschen" "$(as authenticated $A "select public.delete_account()")" '{"ok": true}'
eq "Nur A gelöscht, alles kaskadiert" "$(q -c "select (select string_agg(right(id::text,1),'') from auth.users)||(select string_agg(right(id::text,1),'') from public.profiles)||(select string_agg(right(user_id::text,1),'') from public.game_states)||(select count(*) from auth.sessions)")" "bbb0"
has "Alter Token nach dem Löschen: kein neuer Stand" "$(as authenticated $A "select public.save_state(0,'{}')")" 'foreign key'
eq "Löschen noch einmal: harmlos" "$(as authenticated $A "select public.delete_account()")" '{"ok": true}'
echo "$n Prüfungen, $([ $fail = 0 ] && echo 'alle bestanden' || echo 'MIT FEHLERN')"
exit $fail
