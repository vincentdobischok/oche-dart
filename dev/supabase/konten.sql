-- =====================================================================
-- Oche – Konten und Abgleich (Phase H)
-- So geht's: Supabase-Dashboard → SQL Editor → New query → alles einfügen → Run.
-- Das Skript darf mehrmals laufen: Vorhandene Daten bleiben erhalten.
--
-- Grundsätze
--   * Jeder sieht und ändert nur Eigenes (Row Level Security an allen Tabellen).
--   * Ohne Anmeldung (Rolle anon) geht nichts.
--   * Angemeldete dürfen Tabellen nur lesen. Geschrieben wird ausschließlich über die Funktionen unten.
--   * Die E-Mail-Adresse steht nur in auth.users und ist über die API nie sichtbar.
--   * Funktionen mit erhöhten Rechten liegen im Schema oche_private, das die Data API nicht anbietet. In public stehen nur dünne Hüllen.
-- =====================================================================

begin;

-- ---------- Tabellen ----------
create table if not exists public.profiles (
  id         uuid primary key references auth.users (id) on delete cascade,
  username   text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- 3–20 Zeichen: Buchstaben, Ziffern, _ . - und mindestens ein Buchstabe oder eine Ziffer
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format
  check (username ~ '^[A-Za-z0-9_.-]{3,20}$' and username ~ '[A-Za-z0-9]');
-- Eindeutig ohne Groß-/Kleinschreibung
create unique index if not exists profiles_username_lower on public.profiles (lower(username));

create table if not exists public.game_states (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  version    integer not null default 1,
  data       jsonb not null,
  updated_at timestamptz not null default now()
);
-- Größenlimit: 1,5 MB Text (die App lädt höchstens 900 KB hoch)
alter table public.game_states drop constraint if exists game_states_size;
alter table public.game_states add constraint game_states_size
  check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 1572864);

-- ---------- Row Level Security ----------
alter table public.profiles    enable row level security;
alter table public.game_states enable row level security;

drop policy if exists profiles_select_own on public.profiles;
create policy profiles_select_own on public.profiles
  for select to authenticated using ((select auth.uid()) = id);

drop policy if exists game_states_select_own on public.game_states;
create policy game_states_select_own on public.game_states
  for select to authenticated using ((select auth.uid()) = user_id);

-- ---------- Rechte: erst alles weg, dann nur das Nötige ----------
revoke all on table public.profiles, public.game_states from public, anon, authenticated;
grant select on table public.profiles, public.game_states to authenticated;

-- ---------- Interne Funktionen ----------
create schema if not exists oche_private;
revoke all on schema oche_private from public, anon, authenticated;
grant usage on schema oche_private to authenticated;

-- Gesperrte Namen (Vergleich ohne Groß-/Kleinschreibung und ohne _ . -)
create or replace function oche_private.name_reserved(p_name text)
returns boolean language sql immutable set search_path = '' as $$
  select regexp_replace(lower(p_name), '[_.-]', '', 'g') = any (array[
    'admin', 'administrator', 'root', 'system', 'support', 'help', 'hilfe', 'info', 'kontakt', 'contact', 'team', 'staff', 'moderator', 'mod',
    'oche', 'ocheapp', 'ocheteam', 'ocheadmin', 'ochesupport', 'offiziell', 'official', 'security', 'datenschutz', 'privacy', 'impressum',
    'null', 'undefined', 'anonymous', 'anonym', 'deleted', 'geloescht', 'user', 'username', 'benutzer', 'benutzername',
    'spieler', 'player', 'gast', 'guest', 'bot', 'profil', 'profile', 'hauptprofil', 'konto', 'account', 'api', 'login', 'supabase'
  ]);
$$;

-- Benutzername setzen oder ändern → {ok:true} oder {ok:false, reason:'invalid'|'reserved'|'taken'}
create or replace function oche_private.set_username(p_name text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_name is null or p_name !~ '^[A-Za-z0-9_.-]{3,20}$' or p_name !~ '[A-Za-z0-9]' then
    return jsonb_build_object('ok', false, 'reason', 'invalid');
  end if;
  if oche_private.name_reserved(p_name) then
    return jsonb_build_object('ok', false, 'reason', 'reserved');
  end if;
  insert into public.profiles as p (id, username) values (me, p_name)
    on conflict (id) do update set username = excluded.username, updated_at = now();
  return jsonb_build_object('ok', true);
exception
  when unique_violation then return jsonb_build_object('ok', false, 'reason', 'taken');
end;
$$;

-- Spielstand schreiben, aber nur auf die erwartete Version (0 = es gibt noch keinen)
-- → {ok:true, version:neu} oder {ok:false, version:aktuell} (0 = keiner vorhanden)
create or replace function oche_private.save_state(p_expected integer, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
  v  integer;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if p_expected is null or p_expected < 0 or p_data is null then
    raise exception 'bad request' using errcode = '22023';
  end if;
  if p_expected = 0 then
    insert into public.game_states (user_id, version, data) values (me, 1, p_data)
      on conflict (user_id) do nothing returning version into v;
  else
    update public.game_states set data = p_data, version = version + 1, updated_at = now()
      where user_id = me and version = p_expected returning version into v;
  end if;
  if v is not null then return jsonb_build_object('ok', true, 'version', v); end if;
  select version into v from public.game_states where user_id = me;
  return jsonb_build_object('ok', false, 'version', coalesce(v, 0));
end;
$$;

-- Eigenes Konto löschen. Benutzername und Spielstand hängen per „on delete cascade“ daran.
create or replace function oche_private.delete_account()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  delete from auth.users where id = me;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------- Hüllen für die Data API (laufen mit den Rechten des Aufrufers) ----------
create or replace function public.set_username(p_name text)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.set_username(p_name); $$;

create or replace function public.save_state(p_expected integer, p_data jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.save_state(p_expected, p_data); $$;

create or replace function public.delete_account()
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.delete_account(); $$;

revoke all on all functions in schema oche_private from public, anon, authenticated;
revoke all on function public.set_username(text), public.save_state(integer, jsonb), public.delete_account() from public, anon, authenticated;
grant execute on function oche_private.set_username(text), oche_private.save_state(integer, jsonb), oche_private.delete_account() to authenticated;
grant execute on function public.set_username(text), public.save_state(integer, jsonb), public.delete_account() to authenticated;

commit;

-- Data API sofort über die neuen Funktionen informieren
notify pgrst, 'reload schema';
