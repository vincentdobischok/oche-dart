# Gemeinsamer Unterbau der SQL-Prüfungen (mit „source“ einbinden): lokales PostgreSQL im Temp-Ordner, nachgebaut wie Supabase.
# Danach da: $D (Ordner mit den SQL-Dateien), q (psql als Rolle postgres), as <Rolle> <Nutzer-ID> <SQL> (Aufruf wie über die Data API), ok/eq/has.
BIN=$(ls -d /usr/lib/postgresql/*/bin 2>/dev/null | sort -V | tail -1)
[ -n "$BIN" ] || { command -v initdb >/dev/null && BIN=$(dirname "$(command -v initdb)"); }
[ -n "$BIN" ] || { echo "SKIP PostgreSQL nicht installiert – SQL nicht geprüft"; exit 0; }
D=$(mktemp -d); cp "$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"/supabase/*.sql "$D/"; chmod 755 "$D"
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
# als Nutzer: Rolle und Token-Inhalt wie bei PostgREST setzen
as() { local role=$1 sub=$2; shift 2; U=authenticator q -c "begin; set local role $role; select set_config('request.jwt.claims','{\"sub\":\"$sub\"}',true) where false; set local request.jwt.claims = '{\"sub\":\"$sub\"}'; $*; commit;"; }

