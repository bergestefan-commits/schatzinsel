-- Schatzinsel: Datenbank in Supabase einrichten.
-- Einmal im Supabase-Dashboard unter "SQL Editor" einfügen und ausführen.
--
-- Datensparsam: pro Kind nur ein Vorname, die Minuten pro Tag und der Spielstand.
-- Kinder haben kein eigenes Konto. Ein Elternteil meldet sich auf dem iPad einmal an;
-- alle Spieler gehören diesem Eltern-Konto (Spalte owner). Row Level Security sorgt dafür,
-- dass jedes Eltern-Konto nur seine eigenen Spieler sehen und ändern kann.

create table if not exists public.spieler (
  id          uuid primary key,
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 20),
  minuten     integer not null default 15 check (minuten between 0 and 180),
  stand       jsonb,
  tag         jsonb,
  updated_at  timestamptz not null default now()
);

create index if not exists spieler_owner_idx on public.spieler (owner);

alter table public.spieler enable row level security;

-- Seit 2026 sind neue Tabellen nicht mehr automatisch über die API erreichbar: ausdrücklich freigeben,
-- und zwar nur für angemeldete Nutzer (nicht für anonyme Aufrufe).
revoke all on public.spieler from anon;
grant select, insert, update, delete on public.spieler to authenticated;

drop policy if exists "Eltern lesen eigene Spieler" on public.spieler;
drop policy if exists "Eltern legen eigene Spieler an" on public.spieler;
drop policy if exists "Eltern ändern eigene Spieler" on public.spieler;
drop policy if exists "Eltern löschen eigene Spieler" on public.spieler;

create policy "Eltern lesen eigene Spieler" on public.spieler
  for select to authenticated using (owner = (select auth.uid()));
create policy "Eltern legen eigene Spieler an" on public.spieler
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "Eltern ändern eigene Spieler" on public.spieler
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "Eltern löschen eigene Spieler" on public.spieler
  for delete to authenticated using (owner = (select auth.uid()));

-- 2.15: Statistik (Taler-Tafel und Dinge-Tafel) pro Spieler und Tag, für immer aufbewahrt.
-- Das Spiel selbst behält nur die letzten 7 Tage; hier bleibt jeder Tag stehen.
-- taler = {"verkauf": 120, "gehalt": 40, …}, dinge = {"holz": {"g": 12, "v": 8}, …}
-- (g = gesammelt, k = gekauft, v = verbraucht, h = verkauft).
-- Diese Datei kann komplett noch einmal ausgeführt werden; Vorhandenes bleibt erhalten.
create table if not exists public.statistik (
  spieler     uuid not null references public.spieler (id) on delete cascade,
  tag         date not null,
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  taler       jsonb not null default '{}'::jsonb,
  dinge       jsonb not null default '{}'::jsonb,
  updated_at  timestamptz not null default now(),
  primary key (spieler, tag)
);

create index if not exists statistik_owner_idx on public.statistik (owner);

alter table public.statistik enable row level security;

revoke all on public.statistik from anon;
grant select, insert, update, delete on public.statistik to authenticated;

drop policy if exists "Eltern lesen eigene Statistik" on public.statistik;
drop policy if exists "Eltern schreiben eigene Statistik" on public.statistik;
drop policy if exists "Eltern ändern eigene Statistik" on public.statistik;
drop policy if exists "Eltern löschen eigene Statistik" on public.statistik;

create policy "Eltern lesen eigene Statistik" on public.statistik
  for select to authenticated using (owner = (select auth.uid()));
create policy "Eltern schreiben eigene Statistik" on public.statistik
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "Eltern ändern eigene Statistik" on public.statistik
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "Eltern löschen eigene Statistik" on public.statistik
  for delete to authenticated using (owner = (select auth.uid()));

-- 4.21: Meine Spiele. Jeder Spieler kann mehrere Spiele mit Namen haben. Das laufende Spiel steht weiter in spieler.stand,
-- die anderen hier (eine Zeile pro Spiel). Wird ein Spieler gelöscht, verschwinden seine Spiele mit.
create table if not exists public.spielstaende (
  id          uuid primary key,
  spieler     uuid not null references public.spieler (id) on delete cascade,
  owner       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 20),
  stand       jsonb not null,
  updated_at  timestamptz not null default now()
);

create index if not exists spielstaende_owner_idx on public.spielstaende (owner);
create index if not exists spielstaende_spieler_idx on public.spielstaende (spieler);

alter table public.spielstaende enable row level security;

revoke all on public.spielstaende from anon;
grant select, insert, update, delete on public.spielstaende to authenticated;

drop policy if exists "Eltern lesen eigene Spiele" on public.spielstaende;
drop policy if exists "Eltern schreiben eigene Spiele" on public.spielstaende;
drop policy if exists "Eltern ändern eigene Spiele" on public.spielstaende;
drop policy if exists "Eltern löschen eigene Spiele" on public.spielstaende;

create policy "Eltern lesen eigene Spiele" on public.spielstaende
  for select to authenticated using (owner = (select auth.uid()));
create policy "Eltern schreiben eigene Spiele" on public.spielstaende
  for insert to authenticated with check (owner = (select auth.uid()));
create policy "Eltern ändern eigene Spiele" on public.spielstaende
  for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()));
create policy "Eltern löschen eigene Spiele" on public.spielstaende
  for delete to authenticated using (owner = (select auth.uid()));

-- 4.22: Statistik pro Spiel. Seit 4.21 kann ein Spieler mehrere Spiele haben; jede Zeile gehört jetzt zu einem Spiel.
-- Vorhandene Zeilen gehören zum ersten Spiel des Spielers, dessen Id gleich der Spieler-Id ist.
alter table public.statistik add column if not exists spiel uuid;
update public.statistik set spiel = spieler where spiel is null;
alter table public.statistik alter column spiel set not null;
alter table public.statistik drop constraint if exists statistik_pkey;
alter table public.statistik add constraint statistik_pkey primary key (spieler, spiel, tag);
