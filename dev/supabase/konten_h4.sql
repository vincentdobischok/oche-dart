-- =====================================================================
-- Oche – Härtung für viele fremde Nutzer (Phase H4)
-- Voraussetzung: konten.sql ist schon gelaufen, möglichst auch konten_h3.sql.
-- So geht's: Supabase-Dashboard → SQL Editor → New query → alles einfügen → Run.
-- Das Skript darf mehrmals laufen: Vorhandene Daten bleiben erhalten.
-- Reihenfolge: Werden konten.sql oder konten_h3.sql später noch einmal ausgeführt, danach auch dieses Skript noch einmal.
--
-- Was dazukommt
--   * Schreibbremse für den eigenen Spielstand und für Match-Ergebnisse. Über der Grenze antwortet der Server mit „429 – später noch einmal“;
--     gespeichert wird dann nichts, auf dem Gerät bleibt alles, und die App sendet es später erneut.
--   * Bremse und strengere Regeln für Benutzernamen (Ausprobieren, Vortäuschen von „Admin“/„Support“). Bestehende Namen bleiben gültig.
--   * export_account(): alles, was auf dem Server zum eigenen Konto liegt.
--   * delete_account(): löscht zusätzlich die Einträge im Anmelde-Protokoll der Datenbank.
--   * E-Mail-Adressen, deren Code nie eingegeben wurde, werden 7 Tage nach der letzten Anforderung gelöscht (nebenbei, sobald jemand einen Benutzernamen speichert).
--
-- Ohne dieses Skript läuft die App unverändert weiter.
-- =====================================================================

begin;

do $$ begin
  if to_regclass('public.game_states') is null or to_regprocedure('oche_private.save_state(integer, jsonb)') is null then
    raise exception 'Bitte zuerst dev/supabase/konten.sql ausführen.';
  end if;
end $$;

-- ---------- Zähler ----------
create table if not exists oche_private.limits (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind    text not null,
  n       integer not null default 0,
  since   timestamptz not null default now(),
  primary key (user_id, kind)
);
alter table oche_private.limits enable row level security;
revoke all on table oche_private.limits from public, anon, authenticated;

create or replace function oche_private.h4_me()
returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return auth.uid();
end;
$$;

-- Zählt p_add zum Zähler dazu. true = noch erlaubt. Erst zählen, dann prüfen: So umgehen gleichzeitige Anfragen die Grenze nicht.
create or replace function oche_private.h4_count(p_me uuid, p_kind text, p_max integer, p_window interval, p_add integer default 1)
returns boolean language plpgsql set search_path = '' as $$
declare v integer;
begin
  insert into oche_private.limits as t (user_id, kind, n, since) values (p_me, p_kind, p_add, now())
    on conflict (user_id, kind) do update set
      n     = case when t.since < now() - p_window then p_add else least(t.n::bigint + p_add, 1000000000)::integer end,
      since = case when t.since < now() - p_window then now() else t.since end
    returning n into v;
  return v <= p_max;
end;
$$;

-- Über der Grenze: Anfrage ganz abbrechen. „PT429“ macht die Data API zu HTTP 429; alles aus dieser Anfrage wird zurückgerollt.
create or replace function oche_private.h4_brake(p_me uuid, p_kind text, p_max integer, p_window interval, p_add integer default 1)
returns void language plpgsql set search_path = '' as $$
begin
  if not oche_private.h4_count(p_me, p_kind, p_max, p_window, p_add) then
    raise exception 'too many requests' using errcode = 'PT429', hint = 'try again later';
  end if;
end;
$$;

-- ---------- Spielstand speichern ----------
-- Die App schreibt je Gerät höchstens alle 4 Sekunden, also rechnerisch 150-mal in 10 Minuten. Zwei Geräte bleiben damit immer unter 400.
-- Dazu 600 MB je Stunde: Ein Spielstand hat selbst nach Jahren unter 0,5 MB, die App lädt nie mehr als 0,9 MB auf einmal hoch.
create or replace function oche_private.save_state_h4(p_expected integer, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := oche_private.h4_me();
begin
  perform oche_private.h4_brake(me, 'save', 400, interval '10 minutes');
  perform oche_private.h4_brake(me, 'save_kb', 614400, interval '1 hour', 1 + coalesce(pg_column_size(p_data), 0) / 1024);
  return oche_private.save_state(p_expected, p_data);
end;
$$;
create or replace function public.save_state(p_expected integer, p_data jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.save_state_h4(p_expected, p_data); $$;

-- ---------- Benutzername ----------
-- Gesperrt: Namen, mit denen sich jemand als Betreiber ausgeben könnte, und ein paar grobe Beleidigungen.
-- Verglichen wird ohne Groß-/Kleinschreibung, ohne _ . - und mit 0→o, 1→i, 3→e, 4→a, 5→s, 7→t („Adm1n“, „0che-Team“).
create or replace function oche_private.name_reserved(p_name text)
returns boolean language sql immutable set search_path = '' as $$
  select x.a = any (r.l) or x.b = any (r.l)
      or x.b ~ '(admin(?!ton)|moderator|support|offiziell|official|hurensohn|wichser|fotze|nigger|siegheil|hitler)'
      or x.b ~ '^(the|die|von|by|my)?(oche|dartpath)(app|darts?|team|crew|service|hilfe|help|info|konto|account|login|bot|security|de|com|game|games)?$'
  from (select regexp_replace(lower(p_name), '[_.-]', '', 'g') as a, translate(regexp_replace(lower(p_name), '[_.-]', '', 'g'), '013457', 'oieast') as b) x,
  (select array[
    'admin', 'administrator', 'root', 'system', 'support', 'help', 'hilfe', 'info', 'kontakt', 'contact', 'team', 'staff', 'moderator', 'mod', 'mods',
    'offiziell', 'official', 'security', 'sicherheit', 'datenschutz', 'privacy', 'impressum', 'legal', 'betreiber', 'owner', 'inhaber', 'service', 'kundendienst',
    'null', 'undefined', 'anonymous', 'anonym', 'deleted', 'geloescht', 'user', 'username', 'benutzer', 'benutzername', 'nobody', 'niemand', 'test',
    'spieler', 'player', 'gast', 'guest', 'bot', 'profil', 'profile', 'hauptprofil', 'konto', 'account', 'api', 'login', 'supabase', 'github', 'webmaster', 'postmaster', 'noreply', 'nazi', 'nazis'
  ] as l) r;
$$;

-- Einträge dieser Nutzer im Anmelde-Protokoll der Datenbank löschen (gibt es nur, wenn „Write audit logs to the database“ eingeschaltet ist oder war).
-- Klappt das nicht (kein Recht, andere Tabellenform, sehr groß), geht alles andere trotzdem weiter.
create or replace function oche_private.h4_unlog(p_ids text[])
returns void language plpgsql set search_path = '' as $$
begin
  if to_regclass('auth.audit_log_entries') is not null and (select reltuples from pg_class where oid = to_regclass('auth.audit_log_entries')) < 200000 then
    delete from auth.audit_log_entries where payload->>'actor_id' = any (p_ids) or payload->'traits'->>'user_id' = any (p_ids);
  end if;
exception when others then null;
end;
$$;

-- Nie bestätigte Adressen aufräumen: Code angefordert, aber nie eingegeben – vielleicht hat jemand eine fremde Adresse eingetippt.
-- Nur ohne Bestätigung, Anmeldung, Benutzernamen und Spielstand. Die 7 Tage zählen ab der letzten Anforderung, nicht ab der ersten: Sonst würde ein
-- gerade erst verschickter Code ungültig, wenn dieselbe Adresse schon vor einer Woche einmal eingetippt wurde.
-- Klappt es nicht (andere Tabellenform, sehr viele Nutzer), stört das nichts.
create or replace function oche_private.h4_clean()
returns void language plpgsql set search_path = '' as $$
declare
  ids text[];
begin
  if not pg_try_advisory_xact_lock(hashtext('oche.h4_clean')) then return; end if;
  if (select reltuples from pg_class where oid = to_regclass('auth.users')) > 200000 then return; end if;
  with gone as (
    delete from auth.users where id in (
      select u.id from auth.users u cross join lateral (select to_jsonb(u) as j) q      -- über jsonb: fehlt eine Spalte, zählt sie als leer
      where u.email_confirmed_at is null and u.last_sign_in_at is null and q.j->>'phone_confirmed_at' is null
        and u.created_at < now() - interval '7 days'
        and greatest(u.created_at, (q.j->>'updated_at')::timestamptz, (q.j->>'confirmation_sent_at')::timestamptz, (q.j->>'recovery_sent_at')::timestamptz) < now() - interval '7 days'
        and not exists (select 1 from public.profiles p where p.id = u.id) and not exists (select 1 from public.game_states g where g.user_id = u.id)
        and not exists (select 1 from auth.sessions x where x.user_id = u.id)
      limit 50 for update of u skip locked)
    returning id::text as id)
  select array_agg(id) into ids from gone;
  if ids is not null then perform oche_private.h4_unlog(ids); end if;
exception when others then null;
end;
$$;

-- → {ok:true} oder {ok:false, reason:'invalid'|'reserved'|'taken'|'rate'}. Höchstens 20 Versuche je Stunde, damit niemand Namen durchprobiert.
create or replace function oche_private.set_username_h4(p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.h4_me();
  r  jsonb;
begin
  if not oche_private.h4_count(me, 'name', 20, interval '1 hour') then return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  -- Den eigenen, schon vergebenen Namen nur anders schreiben geht immer, auch wenn er heute gesperrt wäre
  if p_name ~ '^[A-Za-z0-9_.-]{3,20}$' and exists (select 1 from public.profiles where id = me and lower(username) = lower(p_name)) then
    update public.profiles set username = p_name, updated_at = now() where id = me;
    return jsonb_build_object('ok', true);
  end if;
  r := oche_private.set_username(p_name);
  if (r->>'ok')::boolean then perform oche_private.h4_clean(); end if;
  return r;
end;
$$;
create or replace function public.set_username(p_name text)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.set_username_h4(p_name); $$;

-- ---------- Alles zum eigenen Konto ausgeben ----------
create or replace function oche_private.export_account()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.h4_me();
  o  jsonb;
  s  jsonb := '[]'::jsonb;
  f  jsonb := '{}'::jsonb;
begin
  perform oche_private.h4_brake(me, 'export', 20, interval '1 hour');
  select jsonb_build_object('id', me, 'email', j->'email', 'created_at', j->'created_at', 'email_confirmed_at', j->'email_confirmed_at', 'last_sign_in_at', j->'last_sign_in_at')
    into o from (select to_jsonb(u) as j from auth.users u where u.id = me) q;
  begin      -- Anmeldungen: Zeit, IP-Adresse und Gerätekennung, soweit der Anmeldedienst sie speichert
    select coalesce(jsonb_agg(jsonb_build_object('created_at', j->'created_at', 'refreshed_at', j->'refreshed_at', 'ip', j->'ip', 'user_agent', j->'user_agent')), '[]'::jsonb)
      into s from (select to_jsonb(x) as j from auth.sessions x where x.user_id = me limit 100) q;
  exception when others then s := '[]'::jsonb;
  end;
  if to_regclass('oche_private.fr_offers') is not null then
    f := jsonb_build_object(
      'codes', (select coalesce(jsonb_agg(jsonb_build_object('code', code, 'expires_at', expires_at)), '[]'::jsonb) from oche_private.fr_codes where host = me),
      'permissions', (select coalesce(jsonb_agg(jsonb_build_object('role', case when g.host = me then 'host' else 'friend' end, 'with', p.username, 'created_at', g.created_at, 'until', g.until, 'ended', g.revoked)), '[]'::jsonb)
        from oche_private.fr_grants g left join public.profiles p on p.id = case when g.host = me then g.friend else g.host end where me in (g.host, g.friend)),
      'results', (select coalesce(jsonb_agg(jsonb_build_object('role', case when q.host = me then 'host' else 'friend' end, 'with', p.username, 'state', q.state, 'played_at', q.played_at, 'expires_at', q.expires_at, 'data', q.data)), '[]'::jsonb)
        from oche_private.fr_offers q left join public.profiles p on p.id = case when q.host = me then q.friend else q.host end where me in (q.host, q.friend)),
      'counters', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'n', n, 'since', since)), '[]'::jsonb) from oche_private.fr_tries where user_id = me));
  end if;
  return jsonb_build_object('ok', true, 'exported_at', now(), 'account', o, 'sign_ins', s,
    'username', (select jsonb_build_object('username', username, 'created_at', created_at, 'updated_at', updated_at) from public.profiles where id = me),
    'progress', (select jsonb_build_object('version', version, 'updated_at', updated_at, 'data', data) from public.game_states where user_id = me),
    'friends', f,
    'counters', (select coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'n', n, 'since', since)), '[]'::jsonb) from oche_private.limits where user_id = me));
end;
$$;
create or replace function public.export_account()
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.export_account(); $$;

-- ---------- Konto löschen ----------
-- Alles aus Oche hängt per „on delete cascade“ am Nutzer. Das Anmelde-Protokoll (auth.audit_log_entries) nicht: Dort steht die E-Mail-Adresse
-- weiter, wenn „Write audit logs to the database“ eingeschaltet ist. Deshalb hier mitlöschen; klappt das nicht, wird das Konto trotzdem gelöscht.
create or replace function oche_private.delete_account_h4()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := oche_private.h4_me();
begin
  -- Erst die eigenen Zähler sperren (gleiche Reihenfolge wie beim Speichern): Speichert ein anderes Gerät gerade, wartet das Löschen kurz, statt sich mit ihm zu verklemmen
  perform 1 from oche_private.limits where user_id = me order by kind for update;
  perform oche_private.h4_unlog(array[me::text]);
  return oche_private.delete_account();
end;
$$;
create or replace function public.delete_account()
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.delete_account_h4(); $$;

-- ---------- Match-Ergebnisse (nur, wenn konten_h3.sql gelaufen ist) ----------
do $do$ begin
  if to_regprocedure('oche_private.friend_offer(uuid, uuid, integer, bigint, jsonb)') is not null then
    execute $x$
      create or replace function oche_private.friend_offer_h4(p_id uuid, p_grant uuid, p_rev integer, p_at bigint, p_data jsonb)
      returns jsonb language plpgsql security definer set search_path = '' as $f$
      begin
        perform oche_private.h4_brake(oche_private.h4_me(), 'offer', 600, interval '1 hour');
        return oche_private.friend_offer(p_id, p_grant, p_rev, p_at, p_data);
      end;
      $f$;
      create or replace function public.friend_offer(p_id uuid, p_grant uuid, p_rev integer, p_at bigint, p_data jsonb)
      returns jsonb language sql security invoker set search_path = '' as $f$ select oche_private.friend_offer_h4(p_id, p_grant, p_rev, p_at, p_data); $f$;
    $x$;
  end if;
end $do$;

-- ---------- Rechte: erst alles weg, dann nur das Nötige ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'oche_private' and (p.proname like 'h4\_%' or p.proname like '%\_h4' or p.proname in ('name_reserved', 'export_account')))
              or (n.nspname = 'public' and p.proname in ('save_state', 'set_username', 'delete_account', 'export_account', 'friend_offer')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.nspname = 'public' or f.proname like '%\_h4' or f.proname = 'export_account' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

commit;

-- Data API sofort über die neuen Funktionen informieren
notify pgrst, 'reload schema';
