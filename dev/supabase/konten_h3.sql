-- =====================================================================
-- Oche – Mit Freunden auf einem Handy spielen (Phase H3)
-- Voraussetzung: konten.sql ist schon gelaufen.
-- So geht's: Supabase-Dashboard → SQL Editor → New query → alles einfügen → Run.
-- Das Skript darf mehrmals laufen: Vorhandene Daten bleiben erhalten. An konten.sql ändert es nichts.
--
-- Ablauf
--   1. Gastgeber holt einen Code (friend_code): 8 Ziffern, 10 Minuten gültig, einmal verwendbar, je Gastgeber höchstens einer.
--   2. Freund prüft ihn (friend_check → Benutzername des Gastgebers) und bestätigt (friend_join → Freigabe für 12 Stunden).
--   3. Nach dem Match hinterlegt der Gastgeber das Ergebnis des Freundes als Angebot (friend_offer).
--   4. Der Freund sieht es (friend_sync) und nimmt es an oder lehnt ab (friend_answer). Erst dann rechnet seine eigene App es ein.
--
-- Grundsätze
--   * Alle Tabellen liegen in oche_private. Die Data API bietet dieses Schema nicht an, dazu RLS ohne Regel und ohne Rechte:
--     Angemeldete kommen nur über die Funktionen heran, ohne Anmeldung geht nichts.
--   * Der Gastgeber bekommt nur den Benutzernamen des Freundes und nie Zugriff auf dessen Spielstand (game_states wird hier nicht berührt).
--   * Ein Angebot geht nur an jemanden, der genau diesem Gastgeber vorher zugestimmt hat. Der Freund kann die Freigabe jederzeit beenden.
--   * Aufgeräumt wird nebenbei bei jedem Aufruf. Wird ein Konto gelöscht, verschwindet hier alles mit („on delete cascade“).
-- =====================================================================

begin;

do $$ begin
  if to_regclass('public.profiles') is null or to_regnamespace('oche_private') is null then
    raise exception 'Bitte zuerst dev/supabase/konten.sql ausführen.';
  end if;
end $$;

-- ---------- Tabellen ----------
create table if not exists oche_private.fr_codes (
  id         uuid primary key default gen_random_uuid(),
  host       uuid not null unique references auth.users (id) on delete cascade,
  code       text not null unique check (code ~ '^[0-9]{8}$'),
  expires_at timestamptz not null
);
create table if not exists oche_private.fr_grants (
  id         uuid primary key default gen_random_uuid(),
  code_id    uuid not null unique,                 -- aus welchem Code die Freigabe entstand
  host       uuid not null references auth.users (id) on delete cascade,
  friend     uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  until      timestamptz not null,
  revoked    boolean not null default false,
  check (host <> friend)
);
create index if not exists fr_grants_host   on oche_private.fr_grants (host);
create index if not exists fr_grants_friend on oche_private.fr_grants (friend);
create index if not exists fr_grants_until  on oche_private.fr_grants (until);
create table if not exists oche_private.fr_offers (
  id         uuid primary key,                     -- vergibt das Handy des Gastgebers je Match: noch einmal senden ist harmlos
  grant_id   uuid references oche_private.fr_grants (id) on delete set null,
  host       uuid not null references auth.users (id) on delete cascade,
  friend     uuid not null references auth.users (id) on delete cascade,
  rev        integer not null check (rev between 1 and 1000),
  state      text not null check (state in ('open', 'withdrawn', 'accepted', 'declined')),
  played_at  timestamptz not null,
  data       jsonb,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index if not exists fr_offers_friend  on oche_private.fr_offers (friend, state);
create index if not exists fr_offers_grant   on oche_private.fr_offers (grant_id);
create index if not exists fr_offers_host    on oche_private.fr_offers (host);
create index if not exists fr_offers_expires on oche_private.fr_offers (expires_at);
-- Zähler gegen Ausprobieren: je Nutzer und Art, Fenster siehe fr_limit()
create table if not exists oche_private.fr_tries (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind    text not null,
  n       integer not null default 0,
  since   timestamptz not null default now(),
  primary key (user_id, kind)
);

alter table oche_private.fr_codes  enable row level security;
alter table oche_private.fr_grants enable row level security;
alter table oche_private.fr_offers enable row level security;
alter table oche_private.fr_tries  enable row level security;
revoke all on table oche_private.fr_codes, oche_private.fr_grants, oche_private.fr_offers, oche_private.fr_tries from public, anon, authenticated;

-- ---------- Helfer ----------
create or replace function oche_private.fr_me()
returns uuid language plpgsql stable set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'not signed in' using errcode = '42501'; end if;
  return auth.uid();
end;
$$;

-- Zählt einen Versuch. true = noch erlaubt. Der Zähler steigt vor der Prüfung, damit gleichzeitige Anfragen das Limit nicht umgehen.
create or replace function oche_private.fr_limit(p_me uuid, p_kind text, p_max integer, p_window interval)
returns boolean language plpgsql set search_path = '' as $$
declare v integer;
begin
  insert into oche_private.fr_tries as t (user_id, kind, n, since) values (p_me, p_kind, 1, now())
    on conflict (user_id, kind) do update set
      n     = case when t.since < now() - p_window then 1 else least(t.n + 1, 1000000) end,
      since = case when t.since < now() - p_window then now() else t.since end
    returning n into v;
  return v <= p_max;
end;
$$;

-- Aufräumen ohne Zeitplan: höchstens 200 alte Zeilen je Tabelle und Aufruf, gesperrte Zeilen überspringen.
-- Immer nur einer zugleich: Zwei Aufräumende könnten sonst gegenseitig auf ihre Zeilen warten (Deadlock).
create or replace function oche_private.fr_clean()
returns void language plpgsql set search_path = '' as $$
begin
  if not pg_try_advisory_xact_lock(hashtext('oche.fr_clean')) then return; end if;
  delete from oche_private.fr_codes  where id in (select id from oche_private.fr_codes  where expires_at < now() limit 200 for update skip locked);
  delete from oche_private.fr_offers where id in (select id from oche_private.fr_offers where expires_at < now() limit 200 for update skip locked);
  delete from oche_private.fr_grants where id in (select id from oche_private.fr_grants where until < now() - interval '8 days' limit 200 for update skip locked);
  delete from oche_private.fr_tries  where (user_id, kind) in (select user_id, kind from oche_private.fr_tries where since < now() - interval '1 day' limit 200 for update skip locked);
end;
$$;

create or replace function oche_private.fr_name(p_id uuid)
returns text language sql stable set search_path = '' as $$ select username from public.profiles where id = p_id; $$;
create or replace function oche_private.fr_ms(p_t timestamptz)
returns bigint language sql immutable set search_path = '' as $$ select floor(extract(epoch from p_t) * 1000)::bigint; $$;

-- ---------- Prüfung eines Ergebnisses ----------
-- Zahl im Bereich, p_whole = ganze Zahl
create or replace function oche_private.fr_num(p jsonb, a numeric, b numeric, p_whole boolean default true)
returns boolean language plpgsql immutable set search_path = '' as $$
declare v numeric;
begin
  if p is null or jsonb_typeof(p) <> 'number' or length(p::text) > 24 then return false; end if;
  v := (p #>> '{}')::numeric;
  return v between a and b and (not p_whole or v = trunc(v));
end;
$$;
-- Einzeiliger Text ohne Steuerzeichen und spitze Klammern
create or replace function oche_private.fr_txt(p jsonb, p_min integer, p_max integer)
returns boolean language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'string' then return false; end if;
  return length(p #>> '{}') between p_min and p_max and (p #>> '{}') !~ '[<>[:cntrl:]]';
end;
$$;
create or replace function oche_private.fr_arr(p jsonb, p_min integer, p_max integer)
returns boolean language plpgsql immutable set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) <> 'array' then return false; end if;
  return jsonb_array_length(p) between p_min and p_max;
end;
$$;
-- Eine Aufnahme: [Punkte, Darts, Rest davor oder null, überworfen 0/1, optional [Darts]]
create or replace function oche_private.fr_visit(p jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare g jsonb;
begin
  if not oche_private.fr_arr(p, 4, 5) then return false; end if;
  if not (oche_private.fr_num(p->0, 0, 180) and oche_private.fr_num(p->1, 1, 3) and oche_private.fr_num(p->3, 0, 1)) then return false; end if;
  if (p->>0)::int > 60 * (p->>1)::int then return false; end if;
  if jsonb_typeof(p->2) <> 'null' then
    if not oche_private.fr_num(p->2, 1, 701) then return false; end if;
    if (p->>0)::int > (p->>2)::int then return false; end if;
  end if;
  if (p->>3)::int = 1 and (p->>0)::int <> 0 then return false; end if;
  g := p->4;
  if g is null then return true; end if;
  if not oche_private.fr_arr(g, 1, 3) then return false; end if;
  return not exists (select 1 from jsonb_array_elements(g) e where jsonb_typeof(e) <> 'string' or (e #>> '{}') !~ '^([SDT]([1-9]|1[0-9]|20)|25|BULL|MISS)$');
end;
$$;
-- Ein Mitspieler: {nm, k, l Legs, s Sätze, a Ø des Bots}
create or replace function oche_private.fr_player(p jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
begin
  if jsonb_typeof(p) <> 'object' then return false; end if;
  if exists (select 1 from jsonb_object_keys(p) k where k <> all (array['nm', 'k', 'l', 's', 'a'])) then return false; end if;
  if not (oche_private.fr_txt(p->'nm', 1, 20) and coalesce(p->>'k', '') = any (array['me', 'host', 'guest', 'bot'])) then return false; end if;
  return (not p ? 'l' or oche_private.fr_num(p->'l', 0, 99)) and (not p ? 's' or oche_private.fr_num(p->'s', 0, 9)) and (not p ? 'a' or oche_private.fr_num(p->'a', 1, 120, false));
end;
$$;
-- Das ganze Ergebnis. Die App des Freundes prüft beim Annehmen noch einmal genauer (Reste, Summen, Quoten).
create or replace function oche_private.fr_valid(p jsonb)
returns boolean language plpgsql immutable set search_path = '' as $$
declare
  m    text;
  n    integer;
  x01  boolean;
  dbls boolean;
  chk  boolean;
begin
  if p is null or jsonb_typeof(p) <> 'object' then return false; end if;
  if exists (select 1 from jsonb_object_keys(p) k where k <> all (array['v', 'm', 't', 'f', 'r', 'tg', 'st', 'val', 'w', 'me', 'pl', 'd', 'sv', 'ln', 'dbl', 'co', 'fin', 'q'])) then return false; end if;
  if not oche_private.fr_num(p->'v', 1, 1) or jsonb_typeof(p->'m') is distinct from 'string' then return false; end if;
  m := p->>'m';
  if m <> all (array['mp', 'cricket', 'clock', 'halveit', 'shanghai', 'killer', 'konter', 'droute', 'bobs', 'drill', 'atc', 'ladder', 'random', 'score100']) then return false; end if;
  x01 := m = 'mp'; chk := m in ('ladder', 'random'); dbls := x01 or chk or m in ('bobs', 'drill', 'atc');
  if not (oche_private.fr_txt(p->'t', 1, 80) and oche_private.fr_txt(p->'f', 0, 40) and oche_private.fr_txt(p->'r', 0, 40)) then return false; end if;
  if not oche_private.fr_arr(p->'pl', 2, 8) then return false; end if;
  n := jsonb_array_length(p->'pl');
  if exists (select 1 from jsonb_array_elements(p->'pl') e where not oche_private.fr_player(e)) then return false; end if;
  if (select count(*) from jsonb_array_elements(p->'pl') e where e->>'k' = 'me') <> 1 or (select count(*) from jsonb_array_elements(p->'pl') e where e->>'k' = 'host') <> 1 then return false; end if;
  if not oche_private.fr_num(p->'me', 0, n - 1) then return false; end if;
  if p->'pl'->((p->>'me')::int)->>'k' <> 'me' then return false; end if;
  if not oche_private.fr_arr(p->'w', 0, n) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p->'w') e where not oche_private.fr_num(e, 0, n - 1)) then return false; end if;
  if x01 and jsonb_array_length(p->'w') <> 1 then return false; end if;
  if jsonb_typeof(p->'val') is distinct from 'null' and not oche_private.fr_num(p->'val', -10000, 100000, false) then return false; end if;
  if p ? 'tg' and not oche_private.fr_num(p->'tg', 19, 20) then return false; end if;
  if x01 and (not oche_private.fr_num(p->'st', 301, 701) or (p->>'st')::int not in (301, 501, 701)) then return false; end if;
  if not oche_private.fr_num(p->'d', 0, 9000) then return false; end if;
  -- Aufnahmen, Legs, Doppel, Checkouts: nur, was zum Spiel gehört
  if not oche_private.fr_arr(p->'sv', 0, case when x01 then 2000 when m = 'score100' then 33 else 0 end) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p->'sv') e where not oche_private.fr_visit(e)) then return false; end if;
  if not oche_private.fr_arr(p->'ln', 0, case when x01 then 99 else 0 end) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p->'ln') e where not oche_private.fr_num(e, 0, 999)) then return false; end if;
  if not oche_private.fr_arr(p->'dbl', 0, case when dbls then 6000 else 0 end) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p->'dbl') e
             where case when oche_private.fr_arr(e, 2, 2) then jsonb_typeof(e->0) <> 'string' or (e->>0) !~ '^(D([1-9]|1[0-9]|20)|BULL|)$' or not oche_private.fr_num(e->1, 0, 1) else true end) then return false; end if;
  if jsonb_array_length(p->'dbl') > (p->>'d')::int then return false; end if;
  if not oche_private.fr_arr(p->'co', 4, 4) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p->'co') e where not oche_private.fr_num(e, 0, case when x01 or chk then 6000 else 0 end)) then return false; end if;
  if not oche_private.fr_arr(p->'fin', 0, case when x01 then 99 when chk then 30 else 0 end) then return false; end if;
  if exists (select 1 from jsonb_array_elements(p->'fin') e where not oche_private.fr_num(e, 1, case when x01 then 180 else 170 end)) then return false; end if;
  -- Zähler der Spielstatistik
  if jsonb_typeof(p->'q') is distinct from 'object' then return false; end if;
  if (select count(*) from jsonb_object_keys(p->'q')) > 400 then return false; end if;
  if exists (select 1 from jsonb_each(p->'q') e where e.key !~ '^[a-z0-9_]{1,24}$' or not oche_private.fr_num(e.value, 0, 1000000, false)) then return false; end if;
  return true;
exception when others then
  return false;
end;
$$;

-- ---------- Funktionen für die App ----------
-- 1. Gastgeber: neuer Code (der alte verfällt) → {ok, id, code, ttl Sekunden}
create or replace function oche_private.friend_code()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me  uuid := oche_private.fr_me();
  c   text;
  rid uuid;
begin
  perform oche_private.fr_clean();
  if oche_private.fr_name(me) is null then return jsonb_build_object('ok', false, 'reason', 'noname'); end if;
  if not oche_private.fr_limit(me, 'code', 30, interval '1 hour') then return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  delete from oche_private.fr_codes where host = me;
  for i in 1..8 loop
    -- gen_random_uuid() nutzt den kryptografischen Zufall des Servers; die ersten 48 Bit sind rein zufällig
    c := lpad((('x' || left(replace(gen_random_uuid()::text, '-', ''), 12))::bit(48)::bigint % 100000000)::text, 8, '0');
    insert into oche_private.fr_codes (host, code, expires_at) values (me, c, now() + interval '10 minutes')
      on conflict do nothing returning id into rid;
    exit when rid is not null;
  end loop;
  if rid is null then return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  return jsonb_build_object('ok', true, 'id', rid, 'code', c, 'ttl', 600);
end;
$$;

-- 2. Gastgeber: Hat jemand bestätigt? → {state: open|joined|gone}
create or replace function oche_private.friend_poll(p_id uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
  g  oche_private.fr_grants;
begin
  select * into g from oche_private.fr_grants where code_id = p_id and host = me;
  if found then
    return jsonb_build_object('ok', true, 'state', case when g.revoked then 'gone' else 'joined' end, 'g', g.id, 'name', oche_private.fr_name(g.friend),
      'until', oche_private.fr_ms(g.until), 'now', oche_private.fr_ms(now()));
  end if;
  return jsonb_build_object('ok', true, 'state', case when exists (select 1 from oche_private.fr_codes where id = p_id and host = me and expires_at > now()) then 'open' else 'gone' end);
end;
$$;

-- Freund: höchstens 10 Versuche in 15 Minuten; ein richtiger Code zählt nicht mit
create or replace function oche_private.friend_check(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
  h  uuid;
begin
  if oche_private.fr_name(me) is null then return jsonb_build_object('ok', false, 'reason', 'noname'); end if;
  if not oche_private.fr_limit(me, 'try', 10, interval '15 minutes') then return jsonb_build_object('ok', false, 'reason', 'rate'); end if;
  if p_code is null or p_code !~ '^[0-9]{8}$' then return jsonb_build_object('ok', false, 'reason', 'code'); end if;
  select host into h from oche_private.fr_codes where code = p_code and expires_at > now();
  if h is null then return jsonb_build_object('ok', false, 'reason', 'code'); end if;
  update oche_private.fr_tries set n = greatest(n - 1, 0) where user_id = me and kind = 'try';
  if h = me then return jsonb_build_object('ok', false, 'reason', 'self'); end if;
  return jsonb_build_object('ok', true, 'host', oche_private.fr_name(h));
end;
$$;

-- 3. Freund bestätigt: Code wird verbraucht, Freigabe für 12 Stunden
create or replace function oche_private.friend_join(p_code text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
  r  jsonb := oche_private.friend_check(p_code);
  c  oche_private.fr_codes;
  g  oche_private.fr_grants;
begin
  if not (r->>'ok')::boolean then return r; end if;
  if (select count(*) from oche_private.fr_grants where friend = me and until > now() and not revoked) >= 30 then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  delete from oche_private.fr_codes where code = p_code and host <> me and expires_at > now() returning * into c;   -- genau einer bekommt die Zeile
  if c.id is null then return jsonb_build_object('ok', false, 'reason', 'code'); end if;
  insert into oche_private.fr_grants (code_id, host, friend, until) values (c.id, c.host, me, now() + interval '12 hours') returning * into g;
  return jsonb_build_object('ok', true, 'g', g.id, 'host', oche_private.fr_name(g.host), 'until', oche_private.fr_ms(g.until), 'now', oche_private.fr_ms(now()));
end;
$$;

-- 4. Gastgeber hinterlegt, ersetzt (höhere p_rev) oder nimmt zurück (p_data null)
create or replace function oche_private.friend_offer(p_id uuid, p_grant uuid, p_rev integer, p_at bigint, p_data jsonb)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
  g  oche_private.fr_grants;
  o  oche_private.fr_offers;
  dat jsonb := case when jsonb_typeof(p_data) = 'null' then null else p_data end;
  pt timestamptz;
begin
  if p_id is null or p_grant is null or p_rev is null or p_rev not between 1 and 1000 or p_at is null or p_at not between 1500000000000 and 9000000000000 then
    return jsonb_build_object('ok', false, 'reason', 'bad');
  end if;
  perform oche_private.fr_clean();
  pt := to_timestamp(p_at / 1000.0);
  select * into g from oche_private.fr_grants where id = p_grant and host = me for update;      -- Sperre: Anzahl unten stimmt auch bei gleichzeitigen Anfragen
  if g.id is null then return jsonb_build_object('ok', false, 'reason', 'expired'); end if;
  select * into o from oche_private.fr_offers where id = p_id for update;
  if o.id is not null then
    if o.host <> me or o.friend <> g.friend then return jsonb_build_object('ok', false, 'reason', 'bad'); end if;
    if o.state in ('accepted', 'declined') then return jsonb_build_object('ok', false, 'reason', o.state); end if;
    if p_rev < o.rev then return jsonb_build_object('ok', false, 'reason', 'old'); end if;
    if p_rev = o.rev then return jsonb_build_object('ok', true, 'again', true); end if;           -- schon angekommen, nur die Antwort ging verloren
  end if;
  if o.id is null and (select count(*) from oche_private.fr_offers where grant_id = g.id) >= 60 then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  if dat is null then      -- Zurücknehmen geht immer, auch nach dem Ende der Freigabe
    insert into oche_private.fr_offers as x (id, grant_id, host, friend, rev, state, played_at, data, expires_at)
      values (p_id, g.id, me, g.friend, p_rev, 'withdrawn', least(pt, now()), null, now() + interval '14 days')
      on conflict (id) do update set rev = excluded.rev, state = 'withdrawn', data = null, expires_at = excluded.expires_at where x.host = me and x.state in ('open', 'withdrawn') and x.rev < excluded.rev;
    return jsonb_build_object('ok', true);
  end if;
  if g.revoked then return jsonb_build_object('ok', false, 'reason', 'revoked'); end if;
  -- Gespielt während der Freigabe (ein begonnenes Match darf 6 Stunden überziehen), nachgesendet bis 7 Tage danach
  if pt < g.created_at - interval '5 minutes' or pt > g.until + interval '6 hours' or pt > now() + interval '5 minutes' or now() > g.until + interval '7 days' then
    return jsonb_build_object('ok', false, 'reason', 'expired');
  end if;
  if octet_length(dat::text) > 131072 or not oche_private.fr_valid(dat) then return jsonb_build_object('ok', false, 'reason', 'bad'); end if;
  -- Auch angenommene Ergebnisse liegen noch 14 Tage: je Gastgeber höchstens 20 MB (ein Match braucht wenige KB), damit niemand die Datenbank füllt
  if (o.id is null and (select count(*) from oche_private.fr_offers where friend = g.friend and state = 'open') >= 100)
    or (select coalesce(sum(pg_column_size(data)), 0) from oche_private.fr_offers where host = me) > 20 * 1024 * 1024 then return jsonb_build_object('ok', false, 'reason', 'full'); end if;
  insert into oche_private.fr_offers as x (id, grant_id, host, friend, rev, state, played_at, data, expires_at)
    values (p_id, g.id, me, g.friend, p_rev, 'open', least(pt, now()), dat, now() + interval '30 days')
    on conflict (id) do update set rev = excluded.rev, state = 'open', data = excluded.data, played_at = excluded.played_at, expires_at = excluded.expires_at where x.host = me and x.state in ('open', 'withdrawn') and x.rev < excluded.rev;
  return jsonb_build_object('ok', true);
end;
$$;

-- 5. Offene Angebote (höchstens 10 auf einmal, älteste zuerst) und laufende Freigaben in beide Richtungen
create or replace function oche_private.friend_sync()
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
begin
  perform oche_private.fr_clean();
  return jsonb_build_object('ok', true, 'now', oche_private.fr_ms(now()),
    'n', (select count(*) from oche_private.fr_offers where friend = me and state = 'open' and expires_at > now()),
    'offers', coalesce((select jsonb_agg(jsonb_build_object('id', q.id, 'rev', q.rev, 'host', oche_private.fr_name(q.host), 'at', oche_private.fr_ms(q.played_at), 'data', q.data) order by q.played_at, q.id)
      from (select * from oche_private.fr_offers where friend = me and state = 'open' and expires_at > now() order by played_at, id limit 10) q), '[]'::jsonb),
    'in', coalesce((select jsonb_agg(jsonb_build_object('g', q.id, 'host', oche_private.fr_name(q.host), 'until', oche_private.fr_ms(q.until)))
      from (select distinct on (host) * from oche_private.fr_grants where friend = me and until > now() and not revoked order by host, until desc) q), '[]'::jsonb),
    'out', coalesce((select jsonb_agg(jsonb_build_object('g', q.id, 'name', oche_private.fr_name(q.friend), 'until', oche_private.fr_ms(q.until)))
      from (select distinct on (friend) * from oche_private.fr_grants where host = me and until > now() and not revoked order by friend, until desc) q), '[]'::jsonb));
end;
$$;

-- 6. Freund nimmt an (nur genau die Fassung, die er gesehen hat) oder lehnt ab.
--    Wiederholtes Annehmen liefert dasselbe Ergebnis noch einmal: Die App erkennt es an der Kennung und zählt es nur einmal.
create or replace function oche_private.friend_answer(p_id uuid, p_rev integer, p_yes boolean)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
  o  oche_private.fr_offers;
begin
  select * into o from oche_private.fr_offers where id = p_id and friend = me for update;
  if o.id is null or p_yes is null or p_rev is null then return jsonb_build_object('ok', false, 'reason', 'gone'); end if;
  if not p_yes then
    if o.state = 'accepted' then return jsonb_build_object('ok', false, 'reason', 'accepted'); end if;
    if o.state = 'open' then update oche_private.fr_offers set state = 'declined', data = null, expires_at = now() + interval '14 days' where id = o.id; end if;
    return jsonb_build_object('ok', true);
  end if;
  if o.state = 'open' then
    if o.expires_at < now() then return jsonb_build_object('ok', false, 'reason', 'gone'); end if;
    if o.rev <> p_rev then return jsonb_build_object('ok', false, 'reason', 'changed'); end if;
    update oche_private.fr_offers set state = 'accepted', expires_at = now() + interval '14 days' where id = o.id;
  elsif o.state <> 'accepted' then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  return jsonb_build_object('ok', true, 'id', o.id, 'rev', o.rev, 'host', oche_private.fr_name(o.host), 'at', oche_private.fr_ms(o.played_at), 'data', o.data);
end;
$$;

-- 7. Freigabe beenden: Freund oder Gastgeber, gilt für alle Freigaben zwischen den beiden in dieser Richtung
create or replace function oche_private.friend_end(p_grant uuid)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  me uuid := oche_private.fr_me();
begin
  update oche_private.fr_grants x set revoked = true
    from oche_private.fr_grants g where g.id = p_grant and me in (g.host, g.friend) and x.host = g.host and x.friend = g.friend and not x.revoked;
  return jsonb_build_object('ok', true);
end;
$$;

-- ---------- Hüllen für die Data API (laufen mit den Rechten des Aufrufers) ----------
create or replace function public.friend_code()
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_code(); $$;
create or replace function public.friend_poll(p_id uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_poll(p_id); $$;
create or replace function public.friend_check(p_code text)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_check(p_code); $$;
create or replace function public.friend_join(p_code text)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_join(p_code); $$;
create or replace function public.friend_offer(p_id uuid, p_grant uuid, p_rev integer, p_at bigint, p_data jsonb)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_offer(p_id, p_grant, p_rev, p_at, p_data); $$;
create or replace function public.friend_sync()
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_sync(); $$;
create or replace function public.friend_answer(p_id uuid, p_rev integer, p_yes boolean)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_answer(p_id, p_rev, p_yes); $$;
create or replace function public.friend_end(p_grant uuid)
returns jsonb language sql security invoker set search_path = '' as $$ select oche_private.friend_end(p_grant); $$;

-- ---------- Rechte: erst alles weg, dann nur das Nötige ----------
do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig, n.nspname, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
           where (n.nspname = 'oche_private' and (p.proname like 'fr\_%' or p.proname like 'friend\_%'))
              or (n.nspname = 'public' and p.proname in ('friend_code', 'friend_poll', 'friend_check', 'friend_join', 'friend_offer', 'friend_sync', 'friend_answer', 'friend_end')) loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
    if f.proname like 'friend\_%' then execute format('grant execute on function %s to authenticated', f.sig); end if;
  end loop;
end $$;

commit;

-- Data API sofort über die neuen Funktionen informieren
notify pgrst, 'reload schema';
