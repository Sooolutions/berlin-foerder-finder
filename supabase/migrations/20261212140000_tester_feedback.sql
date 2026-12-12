-- Versteckter Rückmeldebogen /rueckmeldung (Dezember 2026)
-- Öffentlich (anon) darf nur eingefügt werden. Lesen nur im Supabase Dashboard.
-- Bereits per Supabase MCP angewendet, Datei dient der Nachvollziehbarkeit.

create table public.tester_feedback (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  rolle text check (rolle in ('beratung','ehrenamt','verwaltung','studium','privat','anderes')),
  hilfreich smallint check (hilfreich between 1 and 5),
  einfach smallint check (einfach between 1 and 5),
  nutzen text check (nutzen in ('ja','vielleicht','nein')),
  gut text check (char_length(gut) <= 4000),
  fehler_arten text[] not null default '{}' check (
    fehler_arten <@ array['falsche_info','link','technik','unverstaendlich','passt_nicht']::text[]
    and cardinality(fehler_arten) <= 5
  ),
  fehler text check (char_length(fehler) <= 4000),
  fehlt text check (char_length(fehlt) <= 4000),
  sonstiges text check (char_length(sonstiges) <= 4000),
  name text check (char_length(name) <= 200),
  kontakt text check (char_length(kontakt) <= 320),
  zitieren boolean not null default false,
  quelle text check (char_length(quelle) <= 60)
);

comment on table public.tester_feedback is 'Rückmeldungen aus dem versteckten Testfragebogen /rueckmeldung (Dezember 2026). Öffentlich nur Einfügen erlaubt, Lesen ausschließlich im Supabase Dashboard.';
comment on column public.tester_feedback.quelle is 'Optionaler Parameter ?von= aus dem verschickten Link, etwa ash oder max.';

alter table public.tester_feedback enable row level security;

revoke all on public.tester_feedback from anon, authenticated;
grant insert on public.tester_feedback to anon, authenticated;

create policy "Rueckmeldung einfuegen"
  on public.tester_feedback
  for insert
  to anon, authenticated
  with check (true);
