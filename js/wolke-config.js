/* Schatzinsel – Zugang zu Supabase (Speicherung in der Cloud). Leer lassen = alles bleibt nur auf diesem Gerät.
   URL: Supabase-Dashboard > Project Settings > Data API (https://<projekt>.supabase.co).
   Schlüssel: Project Settings > API Keys > "Publishable key" (sb_publishable_…) oder der alte "anon"-Schlüssel.
   Beide dürfen öffentlich im Code stehen: Row Level Security (supabase/schema.sql) schützt die Daten.
   NIE den "secret"- oder "service_role"-Schlüssel hier eintragen! */
const WOLKE = {url: 'https://klkxhippvdtlqwyxwukq.supabase.co', key: 'sb_publishable_3YeiteQWOrDWatTIvFOuGg_2ulKmq3H'};
