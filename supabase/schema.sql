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
