-- Facettenmodell, Facette Bedarf (30. November 2026)
--
-- Angewendet am 30.11.2026 in Supabase über die Migrationen bedarf_facette,
-- bedarf_regeln, bedarf_ableitung_gewichtung und bedarf_trigger_und_befuellung
-- sowie eine Feinabstimmung der Regeln. Diese Datei fasst den Endstand zusammen
-- und kann auf einer leeren Kopie der Datenbank ausgeführt werden.
--
-- Inhalt
-- 1. Sicherung backup.funding_2026_11_30
-- 2. public.vokabular mit den Facetten thema (7 Werte) und bedarf (26 Werte)
-- 3. work.bedarf_regeln mit 294 Ableitungsregeln
-- 4. Spalten bedarf_primaer, bedarf_sekundaer, bedarf_quelle in public.funding
-- 5. work.derive_bedarf, Trigger funding_bedarf, work.bedarf_neu_berechnen
-- 6. Zeitstempel nur bei inhaltlichen Änderungen, apply_fix kennt die neuen Spalten
-- 7. Erstbefüllung und Datenkorrekturen (requires_benefits, benefit_type)


-- 1. Sicherung des Bestands vor dem Umbau
create table if not exists backup.funding_2026_11_30 as table public.funding;

-- 2. Kontrolliertes Vokabular, öffentlich lesbar
create table if not exists public.vokabular (
  facette      text not null check (facette in ('thema', 'bedarf')),
  wert         text not null,
  bezeichnung  text not null,
  oberbegriff  text,
  synonyme     text[] not null default '{}',
  sort         smallint not null default 0,
  beschreibung text,
  primary key (facette, wert)
);
comment on table public.vokabular is 'Gültige Werte der Facetten Thema und Bedarf (Facettenmodell, November 2026). Einzige Quelle für bedarf_primaer und bedarf_sekundaer in public.funding.';

alter table public.vokabular enable row level security;
drop policy if exists "Vokabular öffentlich lesbar" on public.vokabular;
create policy "Vokabular öffentlich lesbar" on public.vokabular for select using (true);

insert into public.vokabular (facette, wert, bezeichnung, oberbegriff, sort, beschreibung) values
  ('thema', 'geld',       'Geld',                          null, 1, 'Existenzsicherung, Schulden, Leistungen'),
  ('thema', 'wohnen',     'Wohnen',                        null, 2, 'Schlafplatz, Wohnung erhalten oder finden'),
  ('thema', 'arbeit',     'Arbeit und Ausbildung',         null, 3, 'Arbeit, Ausbildung, Weiterbildung, Gründung, Schule'),
  ('thema', 'familie',    'Kinder und Familie',            null, 4, 'Schwangerschaft, Kinderbetreuung, Erziehung'),
  ('thema', 'gesundheit', 'Gesundheit und Pflege',         null, 5, 'Psyche, Krankheit, Behinderung, Pflege, Sucht'),
  ('thema', 'ankommen',   'Ankommen in Deutschland',       null, 6, 'Deutsch lernen, Aufenthalt, Anerkennung'),
  ('thema', 'anderes',    'Etwas anderes',                 null, 7, 'Behörden, Recht, Kontakte, Freizeit, Engagement, Gewalt'),
  ('bedarf', 'geld',             'Geld und Existenzsicherung',     'geld',       10, 'Geldleistungen, Zuschüsse, Vergünstigungen'),
  ('bedarf', 'schulden',         'Schulden',                       'geld',       11, 'Schuldnerberatung, Insolvenz, Pfändung'),
  ('bedarf', 'grundversorgung',  'Essen, Kleidung und Grundbedarf','geld',       12, 'Tafeln, Kleiderkammern, Sozialkaufhäuser'),
  ('bedarf', 'notversorgung',    'Notschlafplatz und akute Not',   'wohnen',     20, 'Notübernachtung, Kältehilfe, Notdienste'),
  ('bedarf', 'wohnung_erhalten', 'Wohnung erhalten',               'wohnen',     21, 'Mieterberatung, Mietschulden, drohende Räumung'),
  ('bedarf', 'wohnung_finden',   'Wohnung finden',                 'wohnen',     22, 'Wohnungssuche, Wohnberechtigungsschein, betreutes Wohnen'),
  ('bedarf', 'arbeit',           'Arbeit finden und behalten',     'arbeit',     30, 'Jobsuche, Bewerbung, Ärger im Job'),
  ('bedarf', 'qualifizierung',   'Ausbildung und Weiterbildung',   'arbeit',     31, 'Ausbildung, Studium, Umschulung, Anerkennung'),
  ('bedarf', 'gruendung',        'Gründung und Selbstständigkeit', 'arbeit',     32, 'Gründungsberatung, Finanzierung, Netzwerke'),
  ('bedarf', 'schule',           'Schule und Lernen',              'arbeit',     33, 'Nachhilfe, Lernförderung, Schulsozialarbeit'),
  ('bedarf', 'schwangerschaft',  'Schwangerschaft und Geburt',     'familie',    40, 'Schwangerschaftsberatung, Hebammen, Frühe Hilfen'),
  ('bedarf', 'kinderbetreuung',  'Kinderbetreuung',                'familie',    41, 'Kita, Kindertagespflege, Hort'),
  ('bedarf', 'familie',          'Familie und Erziehung',          'familie',    42, 'Erziehungsberatung, Trennung, Familienzentren'),
  ('bedarf', 'psyche',           'Seelische Gesundheit',           'gesundheit', 50, 'Krisen, psychische Belastung, Psychotherapie'),
  ('bedarf', 'gesundheit',       'Gesundheit und Krankheit',       'gesundheit', 51, 'Medizinische Versorgung, chronische Erkrankung'),
  ('bedarf', 'behinderung',      'Teilhabe bei Behinderung',       'gesundheit', 52, 'Teilhabeberatung, Assistenz, Nachteilsausgleiche'),
  ('bedarf', 'pflege',           'Pflege und Entlastung',          'gesundheit', 53, 'Pflegeberatung, pflegende Angehörige, Alltagshilfe'),
  ('bedarf', 'sucht',            'Sucht',                          'gesundheit', 54, 'Suchtberatung, Drogenhilfe, Selbsthilfe'),
  ('bedarf', 'sprache',          'Deutsch lernen',                 'ankommen',   60, 'Deutschkurse, Sprachcafés, Sprachmittlung'),
  ('bedarf', 'ankommen',         'Ankommen und Aufenthalt',        'ankommen',   61, 'Migrationsberatung, Aufenthalt, Orientierung'),
  ('bedarf', 'behoerden',        'Behörden und Anträge',           'anderes',    70, 'Antragshilfe, Sozialberatung, Lotsen'),
  ('bedarf', 'recht',            'Rechtliche Fragen',              'anderes',    71, 'Rechtsberatung, Verbraucherschutz, Diskriminierung'),
  ('bedarf', 'kontakte',         'Kontakte und Austausch',         'anderes',    72, 'Treffpunkte, Nachbarschaft, gegen Einsamkeit'),
  ('bedarf', 'freizeit',         'Freizeit, Kultur und Sport',     'anderes',    73, 'Kultur, Sport, Ferien, Ermäßigungen für Freizeit'),
  ('bedarf', 'engagement',       'Engagement und Ehrenamt',        'anderes',    74, 'Ehrenamt, Freiwilligendienste'),
  ('bedarf', 'gewaltschutz',     'Schutz vor Gewalt',              'anderes',    75, 'Frauenhäuser, Opferhilfe, Kinderschutz')
on conflict (facette, wert) do update set
  bezeichnung = excluded.bezeichnung, oberbegriff = excluded.oberbegriff,
  sort = excluded.sort, beschreibung = excluded.beschreibung;

-- 3. Ableitungsregeln für den Bedarf (intern, Schema work)
create table if not exists work.bedarf_regeln (
  id      bigserial primary key,
  facette text not null default 'bedarf' check (facette = 'bedarf'),
  bedarf  text not null,
  feld    text not null check (feld in ('titel', 'text', 'tag', 'kategorie')),
  muster  text not null,
  gewicht numeric not null check (gewicht > 0),
  notiz   text,
  foreign key (facette, bedarf) references public.vokabular (facette, wert) on update cascade
);
comment on table work.bedarf_regeln is 'Regeln, aus denen work.derive_bedarf den primären und bis zu zwei sekundäre Bedarfe eines Angebots berechnet. titel und text sind reguläre Ausdrücke ohne Beachtung der Groß und Kleinschreibung, tag und kategorie exakte Werte.';
alter table work.bedarf_regeln enable row level security;

-- 4. Neue Spalten im Bestand
alter table public.funding
  add column if not exists bedarf_primaer   text,
  add column if not exists bedarf_sekundaer text[] not null default '{}',
  add column if not exists bedarf_quelle    text check (bedarf_quelle in ('regel', 'manuell'));
comment on column public.funding.bedarf_primaer is 'Hauptzweck des Angebots als Wert der Facette Bedarf (public.vokabular).';
comment on column public.funding.bedarf_sekundaer is 'Höchstens zwei weitere Bedarfe, die halb zählen.';
comment on column public.funding.bedarf_quelle is 'regel: aus work.bedarf_regeln berechnet und bei Änderungen neu berechnet. manuell: von Hand oder durch die Prüfung gesetzt und vor Neuberechnung geschützt.';


-- 5. Ableitung
create or replace function work.derive_bedarf(p_title text, p_description text, p_tags text[], p_categories text[])
returns table (primaer text, sekundaer text[])
language sql stable
set search_path = ''
as $$
  with treffer as (
    select r.bedarf, r.feld, r.gewicht
    from work.bedarf_regeln r
    where case r.feld
      when 'tag'       then r.muster = any (coalesce(p_tags, '{}'))
      when 'kategorie' then r.muster = any (coalesce(p_categories, '{}'))
      when 'titel'     then coalesce(p_title, '') ~* r.muster
      when 'text'      then coalesce(p_description, '') ~* r.muster
    end
  ),
  punkte as (
    select t.bedarf,
      coalesce(sum(t.gewicht) filter (where t.feld = 'titel'), 0) as titel,
      coalesce(max(t.gewicht) filter (where t.feld = 'text'), 0) as text,
      coalesce(sum(t.gewicht) filter (where t.feld in ('tag', 'kategorie')), 0) as tags_roh
    from treffer t group by t.bedarf
  ),
  bewertet as (
    select p.*, p.titel + p.text + least(p.tags_roh, 4) + greatest(p.tags_roh - 4, 0) * 0.25 as summe
    from punkte p
  ),
  rang as (
    select b.*, row_number() over (order by b.summe desc, b.titel desc, v.sort) as nr
    from bewertet b join public.vokabular v on v.facette = 'bedarf' and v.wert = b.bedarf
  ),
  spitze as (select r.bedarf, r.summe from rang r where r.nr = 1 and r.summe >= 3)
  select
    (select s.bedarf from spitze s),
    coalesce((
      select array_agg(r.bedarf order by r.nr)
      from rang r, spitze s
      where r.nr between 2 and 3
        and r.summe >= greatest(4, 0.4 * s.summe)
        and (r.titel > 0 or r.text > 0 or r.tags_roh >= 8)
    ), '{}'::text[])
$$;

-- Regeln. Gewichte: Titel 8 bis 10 für eindeutige Bezeichnungen, 4 bis 6 für Fachbegriffe,
-- 2 bis 3 für schwache Hinweise und Zielgruppenwörter. Beschreibung 2 (nur das höchste zählt).
-- Tags und Kategorien zählen bis 4 voll, darüber zu einem Viertel.
truncate work.bedarf_regeln;
insert into work.bedarf_regeln (bedarf, feld, muster, gewicht, notiz) values
('geld', 'titel', '[a-zäöüß]geld\M(?!-? ?(bezieh|empfäng|berecht))|(bürgergeld|grundsicherung|sozialhilfe|\mwohngeld|asylbewerberleistung|kinderzuschlag|bafög)(?!-? ?(bezieh|empfäng|berecht))|hilfe zum lebensunterhalt|lastenzuschuss|elterngeld|kindergeld|familienkasse|unterhaltsvorschuss|berufsausbildungsbeihilfe|\mbab\M|stipendi|studienfinanzierung|arbeitslosengeld|\malg ?(i|ii|1|2)\M|krankengeld|mutterschaftsgeld|pflegegeld|pflegewohngeld|blindengeld|gehörlosengeld|sozialgeld|rentenberatung|rentenversicherung|rentenantrag|grundrente|erwerbsminderungsrente|witwenrente|waisenrente|altersrente|rente wegen|bildung und teilhabe|bildungs- und teilhabe|teilhabepaket|bildungspaket|teilhabebetrag|freizeitbonus|berlinpass|berlin ?ticket ?s|sozialticket|härtefonds|notfonds|hilfsfonds|nothilfefonds|erstausstattung|einmalige beihilfe|kautionsdarlehen|mietkaution|heizkostenzuschuss|energiehärtefall|existenzsicherung|sozialleistung|freibetrag', 9, 'Geldleistungen und Vergünstigungen'),
('geld', 'titel', 'amt für soziales|sozialamt', 6, 'Sozialamt: Grundsicherung, Hilfe zum Lebensunterhalt'),
('geld', 'titel', 'finanzberatung|budgetberatung|haushaltsberatung|geldberatung', 6, null),
('geld', 'titel', 'girokonto|basiskonto|\mkonto\M', 6, 'Zugang zu einem Konto'),
('geld', 'titel', 'zuschuss|zuschüsse|beihilfe|finanzielle|finanzierung|förderprogramm|fördermittel|darlehen|mikrokredit|\mkredit|prämie|gutschein|ermäßig|vergünstig|rabatt|befreiung|rundfunkbeitrag|zuzahlung|kostenübernahme|\mgeld\M|geldleistung|einmalzahlung|\mfonds\M|\mbonus', 4, 'Hinweise auf Geld, Zuschuss oder Ermäßigung'),
('geld', 'titel', 'sozialberatung', 3, 'Sozialberatung betrifft meist auch Geld'),
('geld', 'text', 'zuschuss|geldleistung|einmalzahlung|finanzielle (hilfe|unterstützung|förderung)|monatlich[^.]{0,30}euro|euro (pro|im) monat|kostenübernahme', 2, null),
('geld', 'tag', 'Arbeiten_Vergütung', 3, null),
('geld', 'tag', 'Arbeitssuche_Finanzen', 3, null),
('geld', 'tag', 'Ausbildung_Finanzen', 3, null),
('geld', 'tag', 'Erwerbsunfähig_Finanzen', 3, null),
('geld', 'tag', 'Familie_Finanzierung', 3, null),
('geld', 'tag', 'Finanzen_Sozialleistung', 3, null),
('geld', 'tag', 'Finanzen_Stiftung', 3, null),
('geld', 'tag', 'Rente_Finanzen', 3, null),
('geld', 'tag', 'Sonstiges_Finanzen', 3, null),
('geld', 'tag', 'Studium_Finanzen', 3, null),
('geld', 'tag', 'Weiterbildung_Finanzen', 3, null),
('geld', 'tag', 'Übergang_Finanzen', 3, null),
('geld', 'tag', 'FSJ_Finanzen', 2, null),
('geld', 'tag', 'Finanzen_Familie', 2, null),
('geld', 'tag', 'Herausforderung_Finanzen', 2, null),
('geld', 'tag', 'Pflege_Finanzierung', 2, null),
('geld', 'tag', 'Schule_Material', 2, null),
('geld', 'tag', 'Schule_Mittagessen', 2, null),
('geld', 'tag', 'Finanzen_Prekär', 1, null),
('geld', 'tag', 'Finanzen_Selbst', 1, null),
('geld', 'tag', 'Finanzen_regelmäßig-knapp', 1, null),
('geld', 'tag', 'Gründung_Finanzierung', 1, null),
('geld', 'tag', 'Selbstständig_Finanzierung', 1, null),
('geld', 'kategorie', 'Finanzielle Unterstützung', 3, null),
('schulden', 'titel', 'schuld(en|ner)|insolvenz|überschuld|pfändung|p-konto|inkasso|mahnung|zahlungsschwierig', 10, null),
('schulden', 'text', 'schuldnerberatung|schulden|insolvenz|pfändung|überschuldung', 2, null),
('grundversorgung', 'titel', '\mtafel|laib und seele|lebensmittel|essensausgabe|mittagstisch|suppenküche|suppen-?küche|kleiderkammer|kleiderstube|kleiderladen|kleidung|sozialkaufhaus|möbel|gebrauchtwaren|warme mahlzeit|\messen\M(?! auf rädern)|hygiene|duschen|waschmaschine|wäsche|food-?sharing|lebensmittelrettung|second ?hand', 8, null),
('grundversorgung', 'titel', 'frühstück', 4, null),
('grundversorgung', 'text', 'lebensmittel|warme mahlzeit|kleiderkammer|\mtafel|kleidung|möbel', 2, null),
('notversorgung', 'titel', 'notübernachtung|notunterkunft|notschlaf|nachtcaf|kältehilfe|kältebus|wärmebus|wärmestube|wärmehalle|kältetelefon|bahnhofsmission|nachtquartier|übernachtungsstelle|straßenkind|jugendnotdienst|kindernotdienst|mädchennotdienst|inobhutnahme|sleep ?in|notfallunterkunft|krisenunterkunft', 8, null),
('notversorgung', 'titel', 'obdachlos|wohnungslos|ohne wohnung|ohne obdach|streetwork|straßensozialarbeit', 6, null),
('notversorgung', 'titel', 'tagestreff für|tagesstätte für|tageszentrum für|tagesaufenthalt', 6, 'Tagesangebote'),
('notversorgung', 'titel', 'unterkunft', 4, null),
('notversorgung', 'titel', 'für (wohnungs|obdach)lose|(wohnungs|obdach)lose (menschen|frauen|männer)', 2, 'Zielgruppe ohne Wohnung'),
('notversorgung', 'text', 'notübernachtung|notunterkunft|kältehilfe|schlafplatz|obdachlos|wohnungslos|auf der straße', 2, null),
('notversorgung', 'tag', 'Ohne_Fahrzeug', 3, null),
('notversorgung', 'tag', 'Ohne_Not', 3, null),
('notversorgung', 'tag', 'Ohne_Öffentlich', 3, null),
('notversorgung', 'tag', 'Ohne_Bekannte', 1, null),
('notversorgung', 'tag', 'Prekär', 1, null),
('wohnung_erhalten', 'titel', 'mieter|mietrecht|wohnungsnot|mietschulden|mietberatung|räumung|wohnungssicherung|wohnungsnotfall|wohnungserhalt|wohnraumsicherung|wohnungsverlust|energieschulden|stromsperre|soziale wohnhilfe|fachstelle wohnen|wohnhilfe', 8, null),
('wohnung_erhalten', 'titel', 'wohnberatung|wohnungsberatung', 6, null),
('wohnung_erhalten', 'titel', '\mwohngeld|lastenzuschuss|energieberatung|energiespar|stromspar|heizkosten|nebenkosten|betriebskosten|wohnkosten', 4, 'Wohnkosten'),
('wohnung_erhalten', 'text', 'mietrecht|mieterberatung|räumung|mietschulden|wohnungsverlust|kündigung der wohnung|mietvertrag|mieterhöhung', 2, null),
('wohnung_erhalten', 'tag', 'Miete', 2, null),
('wohnung_erhalten', 'tag', 'Eigentum', 1, null),
('wohnung_erhalten', 'kategorie', 'Wohnen', 1, null),
('wohnung_finden', 'titel', 'wohnungssuche|wohnungsvermittlung|wohnungsbörse|wohnraumvermittlung|wohnraumversorgung|wohnberechtigungsschein|\mwbs\M|geschützte(s|n)? marktsegment|housing first|wohnung finden|wohnungen für|wohnplatz|wohnprojekt|wohngemeinschaft|\mwg\M|wohnheim|studierendenwohn|jugendwohn|betreutes (einzel)?wohnen|betreute(s|n)? wohnen|trägerwohnung|übergangswohn|wohnen für hilfe|clearinghaus|wohnungslosenhilfe|azubiwerk', 8, null),
('wohnung_finden', 'titel', 'soziale wohnhilfe|unterkunft|obdachlos|wohnungslos', 4, null),
('wohnung_finden', 'text', 'wohnungssuche|wohnberechtigungsschein|wohnungsvermittlung|wohnung zu finden|eine eigene wohnung', 2, null),
('wohnung_finden', 'tag', 'Betreuung', 2, null),
('wohnung_finden', 'tag', 'Ohne_Bekannte', 2, null),
('wohnung_finden', 'tag', 'Wohnheim', 2, null),
('wohnung_finden', 'tag', 'Heim', 1, null),
('wohnung_finden', 'tag', 'Prekär', 1, null),
('wohnung_finden', 'tag', 'WG', 1, null),
('wohnung_finden', 'kategorie', 'Wohnen', 1, null),
('arbeit', 'titel', 'arbeitsagentur|agentur für arbeit|arbeitsvermittlung|jobvermittlung|bewerbung|arbeitssuche|jobsuche|stellensuche|\mjob|arbeitsmarkt|arbeitsförderung|beschäftigungsförderung|\marbeit(?!erwohlfahrt|skreis|sgemeinschaft|sgruppe)|wiedereinstieg|berufsrückkehr|arbeitnehmer|beschäftigt|faire mobilität|gute arbeit|zuverdienst|beschäftigungsprojekt|integrationsfachdienst|mindestlohn|\mlohn\M|tarifvertrag|gewerkschaft', 8, null),
('arbeit', 'titel', 'jobcenter', 5, 'Jobcenter: Bürgergeld und Arbeitsvermittlung'),
('arbeit', 'titel', 'arbeitslos|erwerbslos', 4, 'meist Zielgruppe'),
('arbeit', 'text', 'jobcenter|bewerbungs|arbeitsplatz|arbeitssuche|jobsuche|arbeitslos|vermittlung in arbeit|ersten arbeitsmarkt', 2, null),
('arbeit', 'tag', 'Arbeiten_Arbeitsklima', 3, null),
('arbeit', 'tag', 'Arbeiten_Jobwechsel', 3, null),
('arbeit', 'tag', 'Arbeitssuche_Beratung', 3, null),
('arbeit', 'tag', 'Arbeitssuche_Bewerbung', 3, null),
('arbeit', 'tag', 'Übergang_Bewerbung', 3, null),
('arbeit', 'tag', 'Übergang_Wiedereinstieg', 3, null),
('arbeit', 'tag', 'Arbeitssuche_Netzwerk', 2, null),
('arbeit', 'tag', 'Arbeitssuchend', 2, null),
('arbeit', 'tag', 'Ausbildung_Miteinander', 2, null),
('arbeit', 'tag', 'Arbeiten', 1, null),
('arbeit', 'tag', 'Arbeiten_Karriere', 1, null),
('arbeit', 'tag', 'Arbeiten_Rente', 1, null),
('arbeit', 'tag', 'Arbeitssuche_Psychisch', 1, null),
('arbeit', 'tag', 'Ausbildung_Perspektive', 1, null),
('arbeit', 'tag', 'Übergang_Praxis', 1, null),
('arbeit', 'kategorie', 'Arbeit', 2, null),
('qualifizierung', 'titel', 'ausbildung|weiterbildung|umschulung|qualifizierung|qualifikation|berufsorientierung|berufsberatung|berufsvorbereitung|berufsschule|meister|aufstiegs|bildungsberatung|lernberatung|studienberatung|studienorientierung|studium|studien(?!finanz)|hochschul|\muni\M|universität|schulabschluss|abschluss nachholen|zweiter bildungsweg|volkshochschule|\mvhs\M|einstiegsqualifizierung|jugendberufsagentur|berufseinstieg|bildungsgutschein|bildungsprämie|anerkennung|lehrgang|zertifikat|berufsabschluss|karriere', 8, null),
('qualifizierung', 'titel', '\mkurs|seminar|workshop|\mlernen\M|bildung\M|bildungs|coaching|mentoring|praktikum|orientierung', 3, 'schwache Hinweise'),
('qualifizierung', 'text', 'weiterbildung|umschulung|ausbildungsplatz|berufsorientierung|qualifizierung|berufsabschluss', 2, null),
('qualifizierung', 'tag', 'Arbeiten_Umschulung', 3, null),
('qualifizierung', 'tag', 'Arbeitssuche_Qualifizierung', 3, null),
('qualifizierung', 'tag', 'Weiterbildung_Karriere', 3, null),
('qualifizierung', 'tag', 'Weiterbildung_Lernen', 3, null),
('qualifizierung', 'tag', 'Übergang_Umschulung', 3, null),
('qualifizierung', 'tag', 'Arbeiten_Karriere', 2, null),
('qualifizierung', 'tag', 'Ausbildung_Berufsschule', 2, null),
('qualifizierung', 'tag', 'Ausbildung_Perspektive', 2, null),
('qualifizierung', 'tag', 'Erwerbsunfähig_Weiterbildung', 2, null),
('qualifizierung', 'tag', 'Sonstiges_Karriere', 2, null),
('qualifizierung', 'tag', 'Sonstiges_Weiterentwicklung', 2, null),
('qualifizierung', 'tag', 'Studium_Unterstützung', 2, null),
('qualifizierung', 'tag', 'Wunsch_Lernen', 2, null),
('qualifizierung', 'tag', 'Übergang_Beratung', 2, null),
('qualifizierung', 'tag', 'Übergang_Orientierung', 2, null),
('qualifizierung', 'tag', 'Übergang_Praxis', 2, null),
('qualifizierung', 'tag', 'Ausbildung', 1, null),
('qualifizierung', 'tag', 'FSJ_Weiterbildung', 1, null),
('qualifizierung', 'tag', 'Rente_Weiterentwicklung', 1, null),
('qualifizierung', 'tag', 'Selbstständig_Weiterbildung', 1, null),
('qualifizierung', 'tag', 'Studium', 1, null),
('qualifizierung', 'tag', 'Weiterbildung', 1, null),
('qualifizierung', 'tag', 'Übergang', 1, null),
('qualifizierung', 'kategorie', 'Bildung', 2, null),
('gruendung', 'titel', 'gründ(ung|er|en\M)|start-?up|(?<!für |für klein|für kleinst)selbsts?tändig|freiberuf|unternehmer|businessplan|einstiegsgeld|nachfolge|coworking|wirtschaftsförderung|\mkmu\M|gewerbe', 8, null),
('gruendung', 'text', 'existenzgründung|selbstständigkeit|selbständigkeit|gründungsberatung|businessplan', 2, null),
('gruendung', 'tag', 'Gründung_Beratung', 3, null),
('gruendung', 'tag', 'Gründung_Businessplan', 3, null),
('gruendung', 'tag', 'Gründung_Erfahrung', 3, null),
('gruendung', 'tag', 'Gründung_Finanzierung', 3, null),
('gruendung', 'tag', 'Gründung_Marketing', 3, null),
('gruendung', 'tag', 'Gründung_Netzwerk', 3, null),
('gruendung', 'tag', 'Gründung_RechtSteuern', 3, null),
('gruendung', 'tag', 'Selbstständig_Erfahrung', 3, null),
('gruendung', 'tag', 'Selbstständig_Finanzierung', 3, null),
('gruendung', 'tag', 'Selbstständig_International', 3, null),
('gruendung', 'tag', 'Selbstständig_Kunden', 3, null),
('gruendung', 'tag', 'Selbstständig_Marketing', 3, null),
('gruendung', 'tag', 'Selbstständig_Nachfolge', 3, null),
('gruendung', 'tag', 'Selbstständig_Netzwerk', 3, null),
('gruendung', 'tag', 'Selbstständig_RechtSteuern', 3, null),
('gruendung', 'tag', 'Wunsch_Gründung', 3, null),
('gruendung', 'tag', 'Gründung', 2, null),
('gruendung', 'tag', 'Gründung_Familie', 2, null),
('gruendung', 'tag', 'Selbstständig', 2, null),
('gruendung', 'tag', 'Selbstständig_Weiterbildung', 2, null),
('gruendung', 'tag', 'Selbstständig_Vereinbarkeit', 1, null),
('gruendung', 'kategorie', 'Wirtschaft', 3, null),
('schule', 'titel', '\mschul(?!d|abschluss|ze?\M)|schüler|nachhilfe|lernförderung|lernhilfe|lerntherapie|hausaufgaben|legasthenie|dyskalkulie|lese-?rechtschreib|lesepaten|lernpaten|leseförderung|willkommensklasse|schulbedarf', 8, null),
('schule', 'titel', 'mobbing', 4, null),
('schule', 'text', 'schüler|nachhilfe|schulsozialarbeit|lernförderung|hausaufgaben', 2, null),
('schule', 'tag', 'Herausforderung_Schule', 3, null),
('schule', 'tag', 'Schule_Lernschwierigkeit', 3, null),
('schule', 'tag', 'Schule_Mobbing', 3, null),
('schule', 'tag', 'Schule_Material', 2, null),
('schule', 'tag', 'Schule_Psyche', 2, null),
('schule', 'tag', 'Schule', 1, null),
('schule', 'tag', 'Schule_Mittagessen', 1, null),
('schule', 'kategorie', 'Bildung', 1, null),
('schwangerschaft', 'titel', 'schwanger|hebamme|wochenbett|stillberatung|mutterschaft|mutterschutz|frühe hilfen|babylotse|familienhebamme|pränatal|kinderwunsch', 8, null),
('schwangerschaft', 'titel', 'geburt|\mbaby|säugling|willkommensbesuch|\mstill(en|gruppe|café)|erstausstattung', 5, null),
('schwangerschaft', 'titel', 'elterngeld', 4, null),
('schwangerschaft', 'text', 'schwanger|hebamme|geburt|frühe hilfen', 2, null),
('schwangerschaft', 'tag', 'Haushalt_Schwanger', 3, null),
('kinderbetreuung', 'titel', '\mkita|kindertagesstätte|kindertagespflege|tagesmutter|tagesvater|tageseltern|kinderbetreuung|betreuungsplatz|\mhort\M|ergänzende förderung und betreuung|eföb|efoeb|krippe|kindergarten|notbetreuung|babysitter|leihoma|leihopa|leihgroßeltern|kinderladen|kinderläden|betreuung von kindern|ferienbetreuung', 8, null),
('kinderbetreuung', 'text', '\mkita|kinderbetreuung|kindertagespflege|betreuungsplatz', 2, null),
('kinderbetreuung', 'tag', 'Arbeiten_Vereinbarkeit', 2, null),
('kinderbetreuung', 'tag', 'Ausbildung_Vereinbarkeit', 2, null),
('kinderbetreuung', 'tag', 'Familie_Vereinbarkeit', 2, null),
('kinderbetreuung', 'tag', 'Herausforderung_Vereinbarkeit', 2, null),
('kinderbetreuung', 'tag', 'Haushalt_Kinder_U6', 1, null),
('kinderbetreuung', 'tag', 'Selbstständig_Vereinbarkeit', 1, null),
('kinderbetreuung', 'tag', 'Sonstiges_Vereinbarkeit', 1, null),
('kinderbetreuung', 'tag', 'Weiterbildung_Vereinbarkeit', 1, null),
('kinderbetreuung', 'tag', 'Übergang_Vereinbarkeit', 1, null),
('familie', 'titel', 'erziehungsberatung|familienberatung|familienzentrum|familienzentren|familienbildung|elternkurs|elternberatung|elterntraining|familienrat|stadtteilmütter|kiezmütter|familienhilfe|hilfen zur erziehung|alleinerziehend|einelternfamilie|erziehungsbeistand', 8, null),
('familie', 'titel', 'famili|eltern(?!geld)|erziehung|trennung|scheidung|umgangsrecht|begleiteter umgang|sorgerecht|unterhalt(?!svorschuss)|\mväter|\mvater\M|\mmütter|\mmutter|vaterschaft|pflegekind|pflegefamilie|pflegeeltern|adoption|krabbel|spielgruppe|elternzeit', 4, null),
('familie', 'titel', 'jugendamt|jugendhilfe', 2, 'Institution'),
('familie', 'titel', 'kind(er)?\M', 2, 'meist Zielgruppe'),
('familie', 'titel', 'kindergeld|kinderzuschlag|unterhaltsvorschuss|elterngeld', 2, 'Familienleistungen'),
('familie', 'text', 'alleinerziehend|erziehung|eltern|trennung|scheidung', 2, null),
('familie', 'tag', 'Haushalt_Alleinerziehend', 3, null),
('familie', 'tag', 'Herausforderung_Kinder', 3, null),
('familie', 'tag', 'Familie_Angebote', 2, null),
('familie', 'tag', 'Familie_Austausch', 2, null),
('familie', 'tag', 'Familie_Psych', 2, null),
('familie', 'tag', 'Familie', 1, null),
('familie', 'tag', 'Familie_Finanzierung', 1, null),
('familie', 'tag', 'Familie_Vereinbarkeit', 1, null),
('familie', 'tag', 'Haushalt_Kinder_6_17', 1, null),
('familie', 'tag', 'Haushalt_Kinder_U6', 1, null),
('familie', 'kategorie', 'Familie', 2, null),
('psyche', 'titel', 'psych|seelisch|seelsorge|krisendienst|krisentelefon|krisenhilfe|depression|\mangst|panik|trauer|trauma|suizid|burn-?out|sorgentelefon|kummer|lebensberatung|essstörung|zwangsstörung|ptbs|selbstverletz', 8, null),
('psyche', 'text', 'psychisch|psychosozial|seelisch|\mkrise|depression|psychotherap', 2, null),
('psyche', 'tag', 'Arbeitssuche_Psychisch', 3, null),
('psyche', 'tag', 'Herausforderung_Psyche', 3, null),
('psyche', 'tag', 'Sonstiges_Psyche', 3, null),
('psyche', 'tag', 'Studium_Psyche', 3, null),
('psyche', 'tag', 'Beeinträchtigung_Psychisch', 2, null),
('psyche', 'tag', 'Familie_Psych', 2, null),
('psyche', 'tag', 'Pflege_Psychisch', 2, null),
('psyche', 'tag', 'Schule_Psyche', 2, null),
('gesundheit', 'titel', 'gesundheit|krank|\märzt|\marzt|medizin|klinik|ambulanz|therapie|physio|\mergo|logopäd|\mreha|vorsorge(?!vollmacht)|impf|\mzahn|\mhiv|\maids|sexuelle gesundheit|krebs|diabetes|chronisch|patient|hospiz|palliativ|ernährung|prävention|clearingstelle|krankenversicherung|behandlung|medibüro|open med|aidshilfe|hepatitis|tuberkulose|\mkur\M', 6, null),
('gesundheit', 'titel', 'selbsthilfe', 4, null),
('gesundheit', 'text', 'krankheit|erkrank|gesundheitlich|chronisch|medizinisch|ärztlich|krankenversicherung', 2, null),
('gesundheit', 'tag', 'Beeinträchtigung_Chronisch', 3, null),
('gesundheit', 'tag', 'Arbeiten_Gesundheit', 2, null),
('gesundheit', 'tag', 'Erwerbsunfähig_Gesundheit', 2, null),
('gesundheit', 'tag', 'Gesundheit_Anbindung', 2, null),
('gesundheit', 'tag', 'Gesundheit_Umgang', 2, null),
('gesundheit', 'tag', 'Gesundheit_Unterstützung', 2, null),
('gesundheit', 'tag', 'Herausforderung_Gesundheit', 2, null),
('gesundheit', 'tag', 'Rente_Gesundheit', 2, null),
('gesundheit', 'tag', 'Erwerbsunfähig', 1, null),
('gesundheit', 'tag', 'Gesundheit_Austausch', 1, null),
('gesundheit', 'kategorie', 'Gesundheit', 2, null),
('behinderung', 'titel', 'behinder|beeinträchtig|inklusion|inklusiv|(?<!bildung und |bildungs- und )teilhabe(?!paket|betrag)|eingliederungshilfe|schwerbehindert|barrierefrei|\mblind|sehbehindert|gehörlos|schwerhörig|\mtaub|gebärden|rollstuhl|sonderfahrdienst|telebus|persönliches budget|\meutb\M|lebenshilfe|autis|down-syndrom|frühförderung|integrationsfachdienst|merkzeichen|mobilitätshilfe|assistenz|werkstatt für|\mwfbm?\M', 8, null),
('behinderung', 'text', 'behinderung|beeinträchtigung|schwerbehindert|barrierefrei|inklusion|eingliederungshilfe', 2, null),
('behinderung', 'tag', 'Beeinträchtigung_Sinne', 3, null),
('behinderung', 'tag', 'Beeinträchtigung_Körperlich', 2, null),
('behinderung', 'tag', 'Beeinträchtigung_Stark', 2, null),
('behinderung', 'tag', 'Erwerbsunfähig_Alltag', 2, null),
('behinderung', 'tag', 'Beeinträchtigung_Gering', 1, null),
('behinderung', 'tag', 'Erwerbsunfähig', 1, null),
('pflege', 'titel', '(?<!kindertages)pflege(?!kind|familie|eltern)|demenz|alzheimer|kurzzeitpflege|(?<!kinder)tagespflege|verhinderungspflege|hauskrankenpflege|pflegeheim|seniorenheim|altenheim|essen auf rädern|hausnotruf|altenhilfe|seniorenhilfe|haushaltshilfe|hilfe im haushalt|alltagshilfe|pflegende angehörige', 8, null),
('pflege', 'titel', 'angehörig|entlastungsbetrag|entlastungsangebot|senioren', 4, null),
('pflege', 'text', 'pflegebedürftig|pflegegrad|pflegende angehörige|demenz|pflegekasse', 2, null),
('pflege', 'tag', 'Herausforderung_Pflege', 3, null),
('pflege', 'tag', 'Pflege_Beratung', 3, null),
('pflege', 'tag', 'Pflege_Informationen', 3, null),
('pflege', 'tag', 'Pflege_Vereinbarkeit', 3, null),
('pflege', 'tag', 'Pflege', 2, null),
('pflege', 'tag', 'Pflege_Austausch', 2, null),
('pflege', 'tag', 'Pflege_Finanzierung', 2, null),
('pflege', 'tag', 'Pflege_Psychisch', 2, null),
('pflege', 'tag', 'Rente_Alltag', 2, null),
('sucht', 'titel', 'sucht|drogen|alkohol|glücksspiel|substitution|konsumraum|drogenkonsum|(?<!un)abhängigkeit|nikotin|rauchentwöhnung|fixpunkt|kontaktladen|harm reduction|drug ?checking|anonyme alkoholiker|blaues kreuz|guttempler|cannabis|kreuzbund|abstinenz', 9, null),
('sucht', 'text', 'sucht|drogen|alkohol|abhängig', 2, null),
('sprache', 'titel', 'deutschkurs|deutsch lernen|deutsch-?lernen|sprachkurs|sprachcaf|sprachförderung|sprachtreff|integrationskurs|alphabetisierung|sprachtandem|\mtandem|deutschförderung|\mdaf\M|\mdaz\M|deutsch als (fremd|zweit)sprache|sprachmittl|dolmetsch|sprachlotse|berufssprachkurs|deufö|sprachschule|konversation|lesen und schreiben|grundbildung|sprachpaten', 9, null),
('sprache', 'text', 'deutschkurs|sprachkurs|integrationskurs|deutsch lernen|deutschkenntnisse verbessern', 2, null),
('sprache', 'tag', 'Herausforderung_Deutschland', 1, null),
('ankommen', 'titel', 'migrationsberatung|migrationsdienst|migrationssozialdienst|asylberatung|asylverfahren|flüchtlingsberatung|(?<!tages)aufenthalt|einbürgerung|ausländerbehörde|landesamt für einwanderung|willkommenszentrum|ankommen|ankunft|integrationsberatung|neu in berlin|neu in deutschland|duldung|visum|staatsangehörig|bleiberecht|zuwanderung', 8, null),
('ankommen', 'titel', 'anerkennung', 3, null),
('ankommen', 'titel', 'migra|flücht|geflüchtet|\masyl|zugewandert|ausländer|willkommen(?!sbesuch|sklasse)|integration(?!sfachdienst|skurs)|interkulturell|newcomer|refugee|arrival|welcome|diaspora|eu-bürger|unionsbürger', 3, 'Zielgruppenwörter als schwacher Hinweis'),
('ankommen', 'titel', 'ukrain|syri|arab|türk|afghan|vietnam|russisch|polnisch|persisch|farsi|kurdisch|\mroma\M', 3, 'Herkunft oder Sprache als schwacher Hinweis'),
('ankommen', 'text', 'aufenthaltsrecht|asylverfahren|geflüchtete|migrationsberatung|einbürgerung|neu in deutschland|zugewanderte', 2, null),
('ankommen', 'tag', 'Herausforderung_Deutschland', 3, null),
('ankommen', 'tag', 'Drittstaat', 1, null),
('ankommen', 'tag', 'EU', 1, null),
('ankommen', 'tag', 'Syrisch', 1, null),
('ankommen', 'tag', 'Türkisch', 1, null),
('ankommen', 'tag', 'Ukrainisch', 1, null),
('ankommen', 'kategorie', 'Integration', 3, null),
('behoerden', 'titel', 'antrag|anträge|antragshilfe|ausfüllhilfe|formular|behördenlots|bürgerberatung|sozialberatung|soziale beratung|lotsendienst|wegweiser|ombudsstelle|widerspruch|bürgeramt|behörde|\mämter|post vom amt|briefe vom amt', 8, null),
('behoerden', 'titel', 'amt für soziales|sozialamt|jobcenter', 4, 'Ämter'),
('behoerden', 'titel', 'orientierung|lotse|stadtteilzentrum|nachbarschaftszentrum|nachbarschaftshaus', 3, null),
('behoerden', 'text', 'anträge|antrag stellen|beim ausfüllen|formulare|behördengänge|behörden|ämtern|widerspruch', 2, null),
('behoerden', 'tag', 'Erwerbsunfähig_Behörden', 3, null),
('behoerden', 'tag', 'Finanzen_Behörde', 3, null),
('behoerden', 'tag', 'Herausforderung_Bürokratie', 2, null),
('behoerden', 'tag', 'Herausforderung_Orientierung', 2, null),
('behoerden', 'tag', 'Sonstiges_Orientierung', 2, null),
('behoerden', 'tag', 'Sonstiges_Beratung', 1, null),
('recht', 'titel', 'rechtsberatung|rechtshilfe|anwalt|anwält|juristisch|beratungshilfe|prozesskostenhilfe|verbraucherzentrale|verbraucherschutz|verbraucherberatung|diskriminierung|schlichtung|mediation|betreuungsverein|rechtliche betreuung|betreuungsbehörde|vorsorgevollmacht|patientenverfügung|testament|erbrecht|straffällig|haftentlass|\mhaft\M|bewährungshilfe|gerichtshilfe|sozialrecht|arbeitsrecht|asylrecht|aufenthaltsrecht|familienrecht|law clinic|schiedsamt|schiedsstelle', 8, null),
('recht', 'titel', '\mrecht|rechtlich|\mrechte\M|\mgericht(?!e\M|en\M)', 4, null),
('recht', 'text', 'rechtsberatung|rechtliche beratung|anwältin|anwalt|widerspruch|\mklage', 2, null),
('recht', 'tag', 'Gründung_RechtSteuern', 1, null),
('recht', 'tag', 'Selbstständig_RechtSteuern', 1, null),
('kontakte', 'titel', 'treff|begegnung|einsam|gesprächskreis|austausch|kontaktstelle|besuchsdienst|seniorenfreizeit|freundeskreis|stammtisch|silbernetz|telefonkette|plaudertelefon|patenschaft|mentoring|selbsthilfekontakt', 6, null),
('kontakte', 'titel', 'nachbarschaft|stadtteilzentr|mehrgenerationenhaus|kiezladen|kiezhaus', 4, 'Orte, an denen viele Angebote stattfinden'),
('kontakte', 'titel', 'caf(é|e)\M|gruppe|selbsthilfe|paten\M|queer|lsbti|lgbt|gemeinschaft', 3, null),
('kontakte', 'text', 'einsam|kontakte knüpfen|neue leute|austausch mit anderen|treffpunkt|begegnung', 2, null),
('kontakte', 'tag', 'Herausforderung_Einsam', 3, null),
('kontakte', 'tag', 'Rente_Sozial', 3, null),
('kontakte', 'tag', 'Erwerbsunfähig_Sozial', 2, null),
('kontakte', 'tag', 'Herausforderung_Sozial', 2, null),
('kontakte', 'tag', 'Sonstiges_Sozial', 2, null),
('kontakte', 'tag', 'Studium_Anbindung', 2, null),
('kontakte', 'tag', 'Studium_Austausch', 2, null),
('kontakte', 'tag', 'Wunsch_Sozial', 2, null),
('kontakte', 'tag', 'Arbeitssuche_Netzwerk', 1, null),
('kontakte', 'tag', 'Ausbildung_Miteinander', 1, null),
('kontakte', 'tag', 'FSJ_Austausch', 1, null),
('kontakte', 'tag', 'Familie_Austausch', 1, null),
('kontakte', 'tag', 'Gesundheit_Austausch', 1, null),
('kontakte', 'tag', 'Pflege_Austausch', 1, null),
('kontakte', 'tag', 'Weiterbildung_Austausch', 1, null),
('kontakte', 'tag', 'Übergang_Netzwerk', 1, null),
('freizeit', 'titel', 'hochschulsport|betriebssport|vereinssport|unisport', 10, null),
('freizeit', 'titel', 'kulturpass|kulturticket|familienpass|superferienpass|ferienpass|jugendkulturkarte|museumssonntag|kulturloge|kultur für alle|theater für alle', 8, null),
('freizeit', 'titel', 'freizeit|(?<!inter)kultur|museum|museen|theater|konzert|\mkino|\moper\M|bibliothek|bücherei|\msport|schwimm|fußball|ferien|\mreise|reisen\M|urlaub|ausflug|erholung|jugendclub|jugendzentrum|abenteuerspielplatz|bauspielplatz|kinderbauernhof|\mmusik|\mkunst|\mtanz|\mmalen|\mchor\M|(?<!kinder|tier)garten|natur|spielmobil|\mzoo|tierpark|\mbad\M|bäder|fitness|bewegung|yoga|wandern|fahrrad', 6, null),
('freizeit', 'text', 'freizeit|kulturelle|ausflüge|sportangebot|ferienfreizeit', 2, null),
('freizeit', 'tag', 'Herausforderung_Freizeit', 3, null),
('freizeit', 'tag', 'Wunsch_Kultur', 3, null),
('freizeit', 'kategorie', 'Kultur', 3, null),
('freizeit', 'kategorie', 'Sport', 3, null),
('engagement', 'titel', 'ehrenamt|freiwillig(?![a-zäöü]* (kranken|renten)?versicher)|engagement|bürgerschaftlich|\mfsj\M|\mföj\M|\mbfd\M|bundesfreiwilligendienst|freiwilligendienst|freiwilligenagentur|ehrenamtskarte|mitmachen|engagier', 8, null),
('engagement', 'text', 'ehrenamtlich engagieren|freiwillig engagieren|ehrenamt', 2, null),
('engagement', 'tag', 'Rente_Ehrenamt', 3, null),
('engagement', 'tag', 'Wunsch_Ehrenamt', 3, null),
('engagement', 'tag', 'FSJ', 2, null),
('engagement', 'tag', 'FSJ_Anerkennung', 2, null),
('engagement', 'tag', 'FSJ_Austausch', 1, null),
('engagement', 'tag', 'FSJ_Finanzen', 1, null),
('engagement', 'tag', 'FSJ_Weiterbildung', 1, null),
('gewaltschutz', 'titel', 'gewalt|frauenhaus|frauenhäuser|zufluchtswohnung|schutzwohnung|zuflucht|krisenwohnung|frauenkrisentelefon|frauennotruf|mädchennotruf|big hotline|\mbig\M|hilfetelefon gewalt|opferhilfe|opferschutz|opferberatung|weißer ring|weisser ring|stalking|(?<!drogen|alkohol|medikamenten|substanz)missbrauch|misshandlung|zwangsheirat|zwangsverheiratung|menschenhandel|ban ying|\mlara\M|wildwasser|tauwetter|strohhalm|kind im zentrum|interventionsstelle|papatya|kinderschutz|sexualisiert|übergriff|genitalverstümmelung|\mfgm', 10, null),
('gewaltschutz', 'text', 'häusliche gewalt|sexualisierte gewalt|gewalt erlebt|von gewalt betroffen|gewaltbetroffen|schutz vor gewalt|frauenhaus', 2, null);

-- 6. Bedarf automatisch setzen: bei jedem neuen oder geänderten Angebot, außer wenn er manuell festgelegt ist
create or replace function work.funding_bedarf_setzen()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  d record;
begin
  -- Wer bedarf_primaer oder bedarf_sekundaer direkt ändert, ohne die Quelle anzugeben, legt den Bedarf manuell fest
  if tg_op = 'UPDATE'
     and new.bedarf_quelle is not distinct from old.bedarf_quelle
     and (new.bedarf_primaer is distinct from old.bedarf_primaer
          or new.bedarf_sekundaer is distinct from old.bedarf_sekundaer) then
    new.bedarf_quelle := 'manuell';
  end if;

  if new.bedarf_quelle is null or new.bedarf_quelle = 'regel' then
    select * into d from work.derive_bedarf(new.title, new.description, new.tags, new.categories);
    new.bedarf_primaer := d.primaer;
    new.bedarf_sekundaer := coalesce(d.sekundaer, '{}');
    new.bedarf_quelle := 'regel';
  end if;

  new.bedarf_sekundaer := coalesce(new.bedarf_sekundaer, '{}');
  if new.bedarf_primaer is not null
     and not exists (select 1 from public.vokabular v where v.facette = 'bedarf' and v.wert = new.bedarf_primaer) then
    raise exception 'Unbekannter Bedarf: %', new.bedarf_primaer;
  end if;
  if exists (select 1 from unnest(new.bedarf_sekundaer) s(w)
             where not exists (select 1 from public.vokabular v where v.facette = 'bedarf' and v.wert = s.w)) then
    raise exception 'Unbekannter Nebenbedarf in %', new.bedarf_sekundaer;
  end if;
  if cardinality(new.bedarf_sekundaer) > 2 then
    raise exception 'Höchstens zwei Nebenbedarfe erlaubt: %', new.bedarf_sekundaer;
  end if;
  if new.bedarf_primaer = any (new.bedarf_sekundaer) then
    raise exception 'Der primäre Bedarf % darf nicht zugleich Nebenbedarf sein', new.bedarf_primaer;
  end if;
  return new;
end $$;

drop trigger if exists funding_bedarf on public.funding;
create trigger funding_bedarf
  before insert or update on public.funding
  for each row execute function work.funding_bedarf_setzen();

-- Zeitstempel nur bei inhaltlichen Änderungen, nicht bei Neuberechnung des Bedarfs
drop trigger if exists update_funding_updated_at on public.funding;
create trigger update_funding_updated_at
  before update on public.funding
  for each row
  when ((to_jsonb(old.*) - array['bedarf_primaer', 'bedarf_sekundaer', 'bedarf_quelle', 'updated_at'])
        is distinct from (to_jsonb(new.*) - array['bedarf_primaer', 'bedarf_sekundaer', 'bedarf_quelle', 'updated_at']))
  execute function public.update_updated_at_column();

-- Neuberechnung nach geänderten Regeln: select work.bedarf_neu_berechnen();
create or replace function work.bedarf_neu_berechnen()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare n integer;
begin
  update public.funding f set bedarf_quelle = 'regel'
  from (
    select f2.id, d.primaer, d.sekundaer
    from public.funding f2
    cross join lateral work.derive_bedarf(f2.title, f2.description, f2.tags, f2.categories) d
    where f2.bedarf_quelle = 'regel'
  ) x
  where f.id = x.id
    and (f.bedarf_primaer is distinct from x.primaer or f.bedarf_sekundaer is distinct from x.sekundaer);
  get diagnostics n = row_count;
  return n;
end $$;

-- apply_fix kennt die neuen Spalten, damit Korrekturen und Rücknahmen sie protokollieren
create or replace function work.apply_fix(p_id uuid, p_patch jsonb, p_reason text, p_source_url text DEFAULT NULL::text)
 returns jsonb
 language plpgsql
 set search_path to 'public', 'work', 'extensions', 'pg_temp'
as $function$
declare
  old_j jsonb; new_j jsonb; r public.funding; k text; changed jsonb := '{}'::jsonb;
  patch jsonb := p_patch - 'id' - 'created_at' - 'updated_at';
begin
  select to_jsonb(f) into old_j from public.funding f where f.id = p_id for update;
  if old_j is null then raise exception 'Angebot % nicht gefunden', p_id; end if;
  r := jsonb_populate_record(null::public.funding, old_j || patch);
  if to_jsonb(r) = old_j then return changed; end if;
  update public.funding set
    title=r.title, description=r.description, organization=r.organization, amount=r.amount,
    application_deadline=r.application_deadline, application_process=r.application_process, url=r.url,
    contact_email=r.contact_email, contact_phone=r.contact_phone, min_age=r.min_age, max_age=r.max_age,
    income_min=r.income_min, income_max=r.income_max, district=r.district,
    requires_children=r.requires_children, requires_marriage=r.requires_marriage,
    education_level=r.education_level, employment_status=r.employment_status, categories=r.categories,
    tags=r.tags, valid_until=r.valid_until, funding_type=r.funding_type,
    benefit_type=r.benefit_type, requires_benefits=r.requires_benefits,
    bedarf_primaer=r.bedarf_primaer, bedarf_sekundaer=r.bedarf_sekundaer, bedarf_quelle=r.bedarf_quelle
  where id = p_id;
  select to_jsonb(f) into new_j from public.funding f where f.id = p_id;
  for k in select jsonb_object_keys(patch) loop
    if (old_j->k) is distinct from (new_j->k) then
      insert into public.funding_changelog(funding_id, field, old_value, new_value, reason, source_url)
      values (p_id, k, old_j->k, new_j->k, p_reason, p_source_url);
      changed := changed || jsonb_build_object(k, jsonb_build_object('alt', old_j->k, 'neu', new_j->k));
    end if;
  end loop;
  return changed;
end $function$;

-- 7. Erstbefüllung ohne Änderung der Zeitstempel (Ergebnis 30.11.2026: 1.529 von 1.529 Angeboten mit Bedarf, 825 mit Nebenbedarf)
update public.funding set bedarf_quelle = 'regel' where bedarf_quelle is null;

-- Datenkorrekturen mit Protokoll in funding_changelog
select work.apply_fix(id, '{"requires_benefits":["Leistung_Bürgergeld"]}'::jsonb,
  'Leistungswert ohne Präfix vereinheitlicht (Facettenumbau, 30.11.2026)', null)
from public.funding where 'Bürgergeld' = any (requires_benefits);

select work.apply_fix(id, jsonb_build_object('benefit_type',
    case when title ~* 'elterngeld' then 'Leistung_Elterngeld' else 'Leistung_Unterhaltsvorschuss' end),
  'Leistungsart gesetzt, damit die Leistungslogik Elterngeld und Unterhaltsvorschuss als mögliche zusätzliche Leistung erkennt (Facettenumbau, 30.11.2026)', null)
from public.funding
where benefit_type is null
  and (title in ('Elterngeld', 'Unterhaltsvorschuss') or title ~ '– (Elterngeldstelle|Unterhaltsvorschusskasse)$');
