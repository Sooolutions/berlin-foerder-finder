-- Bereits auf MehrDrin-Datenbank angewendet (07.12.2026). Hier zur Dokumentation.
--
-- Unterlagen je Angebot: was man zum Antrag oder Termin braucht, mit Direktlinks
-- zu Formularen und Online-Anträgen. Eigenes Feld statt Teil von
-- application_process, weil die Karte eine Checkliste mit Links zeigt, die
-- Standardnachweise übersetzt werden und der Nachtlauf Links getrennt prüft.

alter table public.funding add column if not exists unterlagen jsonb;

comment on column public.funding.unterlagen is
'Unterlagen und Formulare für das Angebot. null = noch nicht erfasst (die Karte zeigt dann nichts). '
'Objekt {"noetig": true|false, "liste": [{"art": "formular|online|nachweis", "name": "…", "url": "https://…", "hinweis": "…"}], '
'"hinweis": "…", "quelle": "https://…", "stand": "JJJJ-MM-TT"}. noetig=false heißt keine Unterlagen nötig, die Liste darf dann '
'Hilfreiches zum Mitbringen enthalten. formular und online brauchen eine direkte https-URL. Für gängige Nachweise die Bezeichnung '
'aus public.vokabular (facette unterlage) wörtlich als name übernehmen, dann übersetzt die Website sie. Bedingungen in hinweis.';

-- Prüfung mit lesbarer Fehlermeldung, null = gültig
create or replace function work.unterlagen_fehler(u jsonb)
returns text language plpgsql immutable set search_path = '' as $$
declare
  it jsonb;
  i int := 0;
begin
  if u is null then return null; end if;
  if jsonb_typeof(u) <> 'object' then return 'muss ein JSON-Objekt sein'; end if;
  if exists (select 1 from jsonb_object_keys(u) k where k not in ('noetig','liste','hinweis','quelle','stand')) then
    return 'unbekannter Schlüssel, erlaubt sind noetig, liste, hinweis, quelle, stand';
  end if;
  if jsonb_typeof(u->'noetig') is distinct from 'boolean' then return 'noetig fehlt oder ist nicht true/false'; end if;
  if u ? 'liste' and jsonb_typeof(u->'liste') <> 'array' then return 'liste muss ein JSON-Array sein'; end if;
  if (u->>'noetig')::boolean and coalesce(jsonb_array_length(u->'liste'), 0) = 0 then
    return 'noetig=true braucht mindestens einen Eintrag in liste';
  end if;
  if coalesce(jsonb_array_length(u->'liste'), 0) > 20 then return 'höchstens 20 Einträge in liste'; end if;
  if coalesce(u->>'quelle', '') !~ '^https://\S+$' then return 'quelle muss eine https-URL sein'; end if;
  if coalesce(u->>'stand', '') !~ '^20\d{2}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$' then
    return 'stand muss ein Datum im Format JJJJ-MM-TT sein';
  end if;
  if u ? 'hinweis' and (jsonb_typeof(u->'hinweis') <> 'string' or length(u->>'hinweis') > 300) then
    return 'hinweis muss Text mit höchstens 300 Zeichen sein';
  end if;
  for it in select value from jsonb_array_elements(coalesce(u->'liste', '[]'::jsonb)) loop
    i := i + 1;
    if jsonb_typeof(it) <> 'object' then return format('Eintrag %s ist kein Objekt', i); end if;
    if exists (select 1 from jsonb_object_keys(it) k where k not in ('art','name','url','hinweis')) then
      return format('Eintrag %s hat einen unbekannten Schlüssel, erlaubt sind art, name, url, hinweis', i);
    end if;
    if coalesce(it->>'art', '') not in ('formular','online','nachweis') then
      return format('Eintrag %s: art muss formular, online oder nachweis sein', i);
    end if;
    if length(btrim(coalesce(it->>'name', ''))) < 3 or length(it->>'name') > 160 then
      return format('Eintrag %s: name fehlt oder ist länger als 160 Zeichen', i);
    end if;
    if it->>'art' in ('formular','online') and coalesce(it->>'url', '') !~ '^https://\S+$' then
      return format('Eintrag %s (%s): Formulare und Online-Anträge brauchen eine direkte https-URL', i, it->>'name');
    end if;
    if it ? 'url' and coalesce(it->>'url', '') !~ '^https://\S+$' then
      return format('Eintrag %s (%s): url muss mit https:// beginnen', i, it->>'name');
    end if;
    if it ? 'hinweis' and (jsonb_typeof(it->'hinweis') <> 'string' or length(it->>'hinweis') > 160) then
      return format('Eintrag %s (%s): hinweis muss Text mit höchstens 160 Zeichen sein', i, it->>'name');
    end if;
  end loop;
  return null;
end $$;

create or replace function work.funding_unterlagen_pruefen()
returns trigger language plpgsql set search_path = '' as $$
declare f text;
begin
  f := work.unterlagen_fehler(new.unterlagen);
  if f is not null then
    raise exception 'Unterlagen ungültig bei "%": %', new.title, f;
  end if;
  return new;
end $$;

drop trigger if exists funding_unterlagen on public.funding;
create trigger funding_unterlagen
  before insert or update of unterlagen on public.funding
  for each row execute function work.funding_unterlagen_pruefen();

alter table public.funding drop constraint if exists funding_unterlagen_check;
alter table public.funding add constraint funding_unterlagen_check check (work.unterlagen_fehler(unterlagen) is null);

-- Werkzeuge des Nachtlaufs kennen das neue Feld
do $mig$
declare d text;
begin
  d := pg_get_functiondef('work.apply_fix(uuid,jsonb,text,text)'::regprocedure);
  if position('unterlagen=r.unterlagen' in d) = 0 then
    d := replace(d, 'bedarf_quelle=r.bedarf_quelle', 'bedarf_quelle=r.bedarf_quelle, unterlagen=r.unterlagen');
    execute d;
  end if;

  d := pg_get_functiondef('work.add_offer(jsonb)'::regprocedure);
  if position('unterlagen' in d) = 0 then
    d := replace(d, 'application_deadline, valid_until)', 'application_deadline, valid_until, unterlagen)');
    d := replace(d, $r$(p->>'application_deadline')::date, (p->>'valid_until')::date)$r$,
                    $r$(p->>'application_deadline')::date, (p->>'valid_until')::date,
    case when jsonb_typeof(p->'unterlagen') = 'object' then p->'unterlagen' end)$r$);
    execute d;
  end if;
end $mig$;

-- Standardnachweise als kontrolliertes Vokabular. Die Bezeichnung ist zugleich
-- der Übersetzungsschlüssel der Website (src/data/unterlagen.ts, src/i18n/*.ts).
alter table public.vokabular drop constraint if exists vokabular_facette_check;
alter table public.vokabular add constraint vokabular_facette_check
  check (facette = any (array['thema'::text, 'bedarf'::text, 'unterlage'::text]));

insert into public.vokabular (facette, wert, bezeichnung, oberbegriff, synonyme, sort, beschreibung) values
('unterlage','ausweis','Personalausweis oder Reisepass','identitaet','{Ausweis,Pass,Lichtbildausweis,Ausweisdokument}',101,'Identitätsnachweis'),
('unterlage','aufenthaltstitel','Aufenthaltstitel','identitaet','{Aufenthaltserlaubnis,Niederlassungserlaubnis,eAT,"Blaue Karte"}',102,'bei ausländischer Staatsangehörigkeit, Bedingung in hinweis'),
('unterlage','gestattung_duldung','Aufenthaltsgestattung oder Duldung','identitaet','{Ankunftsnachweis,Duldung,Gestattung}',103,'für Geflüchtete im Asylverfahren oder mit Duldung'),
('unterlage','meldebescheinigung','Meldebescheinigung','identitaet','{Anmeldebestätigung,Wohnsitznachweis,Meldenachweis}',104,null),
('unterlage','geburtsurkunde_kind','Geburtsurkunde des Kindes','identitaet','{Geburtsurkunde,Geburtsbescheinigung}',105,null),
('unterlage','passfoto','Aktuelles Passfoto','identitaet','{Lichtbild,"biometrisches Foto"}',106,null),
('unterlage','steuer_id','Steuer-Identifikationsnummer','identitaet','{Steuer-ID,IdNr,Steueridentifikationsnummer}',107,null),
('unterlage','sv_nummer','Sozialversicherungsnummer','identitaet','{Rentenversicherungsnummer,SV-Nummer}',108,null),
('unterlage','gesundheitskarte','Gesundheitskarte der Krankenkasse','identitaet','{Versichertenkarte,eGK,Krankenversicherungsnachweis,Krankenkassenkarte}',109,null),
('unterlage','iban','Bankverbindung (IBAN)','identitaet','{Kontoverbindung,Kontonummer}',110,null),
('unterlage','einkommensnachweise','Einkommensnachweise','einkommen','{"Nachweise über Einkünfte",Einkommensbelege}',201,'allgemein, wenn die Quelle nicht genauer wird'),
('unterlage','gehaltsabrechnungen','Lohn- oder Gehaltsabrechnungen','einkommen','{Lohnzettel,Verdienstbescheinigung,Gehaltsnachweis}',202,'Zeitraum in hinweis, z. B. der letzten drei Monate'),
('unterlage','kontoauszuege','Kontoauszüge','einkommen','{Kontoauszug,Umsatzübersicht}',203,'Zeitraum in hinweis'),
('unterlage','vermoegen','Nachweise über Vermögen','einkommen','{Sparbuch,Depotauszug,Bausparvertrag,Lebensversicherung}',204,null),
('unterlage','leistungsbescheid','Aktueller Leistungsbescheid','einkommen','{Bürgergeldbescheid,Bewilligungsbescheid,Sozialhilfebescheid,Wohngeldbescheid,Grundsicherungsbescheid,Leistungsnachweis}',205,'welche Bescheide gelten, in hinweis'),
('unterlage','rentenbescheid','Rentenbescheid','einkommen','{Rentenanpassungsmitteilung}',206,null),
('unterlage','arbeitsvertrag','Arbeitsvertrag','einkommen','{}',207,null),
('unterlage','arbeitsbescheinigung','Arbeitsbescheinigung des Arbeitgebers','einkommen','{Arbeitsbescheinigung}',208,null),
('unterlage','steuerbescheid','Einkommensteuerbescheid','einkommen','{Steuerbescheid}',209,null),
('unterlage','unterhalt','Nachweise über Unterhalt','einkommen','{Unterhaltstitel,Unterhaltsurteil,Unterhaltszahlungen}',210,null),
('unterlage','mietvertrag','Mietvertrag','wohnen','{Untermietvertrag,Nutzungsvertrag}',301,null),
('unterlage','mietbescheinigung','Mietbescheinigung','wohnen','{Vermieterbescheinigung}',302,'vom Vermieter auszufüllen, als formular mit url, wenn ein Vordruck verlinkt ist'),
('unterlage','nebenkosten','Neben- und Heizkostenabrechnung','wohnen','{Betriebskostenabrechnung,Heizkostenabrechnung}',303,null),
('unterlage','wohnungsgeberbestaetigung','Wohnungsgeberbestätigung','wohnen','{Wohnungsgeberbescheinigung}',304,null),
('unterlage','kuendigung_vermieter','Kündigung oder Räumungsklage','wohnen','{Räumungsklage,Kündigungsschreiben,Zwangsräumung}',305,'Schreiben des Vermieters bei drohendem Wohnungsverlust'),
('unterlage','mutterpass','Mutterpass','familie','{}',401,null),
('unterlage','sorgerecht','Nachweis über das Sorgerecht','familie','{Sorgeerklärung,Negativbescheinigung,Sorgerechtsbeschluss}',402,null),
('unterlage','familienpass','Berliner Familienpass','familie','{Familienpass}',403,null),
('unterlage','schuelerausweis','Schülerausweis','ausbildung','{}',501,null),
('unterlage','schulbescheinigung','Schulbescheinigung','ausbildung','{Schulbesuchsbescheinigung}',502,null),
('unterlage','studierendenausweis','Studierendenausweis','ausbildung','{Studentenausweis,Campuscard}',503,null),
('unterlage','immatrikulation','Immatrikulationsbescheinigung','ausbildung','{Studienbescheinigung,Immatrikulationsnachweis}',504,null),
('unterlage','ausbildungsvertrag','Ausbildungsvertrag','ausbildung','{}',505,null),
('unterlage','zeugnisse','Zeugnisse und Abschlüsse','ausbildung','{Schulzeugnis,Abschlusszeugnis,Berufsabschluss}',506,null),
('unterlage','lebenslauf','Lebenslauf','ausbildung','{CV,"tabellarischer Lebenslauf"}',507,null),
('unterlage','befunde','Ärztliche Befunde und Atteste','gesundheit','{Arztbrief,Attest,Gutachten,Befundbericht}',601,null),
('unterlage','schwerbehindertenausweis','Schwerbehindertenausweis','gesundheit','{SB-Ausweis,Feststellungsbescheid}',602,null),
('unterlage','pflegegrad','Bescheid über den Pflegegrad','gesundheit','{Pflegebescheid,Pflegegradbescheid}',603,null),
('unterlage','ermaessigung','Ermäßigungsnachweis','berechtigung','{Berechtigungsnachweis,berlinpass}',701,'welche Nachweise gelten, in hinweis'),
('unterlage','beratungshilfeschein','Beratungshilfeschein','berechtigung','{"Berechtigungsschein Beratungshilfe"}',702,null),
('unterlage','schreiben','Briefe und Bescheide, um die es geht','beratung','{Behördenpost,"Schreiben vom Amt",Bescheide}',801,'zum Beratungsgespräch mitbringen'),
('unterlage','glaeubiger','Mahnungen und Schreiben der Gläubiger','beratung','{Inkassoschreiben,Forderungen,Mahnbescheid}',802,null)
on conflict (facette, wert) do update set bezeichnung = excluded.bezeichnung, oberbegriff = excluded.oberbegriff,
  synonyme = excluded.synonyme, sort = excluded.sort, beschreibung = excluded.beschreibung;

comment on table public.vokabular is
'Gültige Werte der Facetten Thema und Bedarf (Facettenmodell, November 2026) sowie der Standardunterlagen (facette unterlage, Dezember 2026). '
'Einzige Quelle für bedarf_primaer und bedarf_sekundaer in public.funding; die Bezeichnungen der Facette unterlage sind die Namen gängiger Nachweise in funding.unterlagen.';

-- Nachtrag am selben Tag: vier weitere Standardnachweise, die in amtlichen Listen häufig vorkommen
insert into public.vokabular (facette, wert, bezeichnung, oberbegriff, synonyme, sort, beschreibung) values
('unterlage','kv_pv','Nachweis über Kranken- und Pflegeversicherung','identitaet','{Krankenversicherungsnachweis,Versicherungsbescheinigung,Mitgliedsbescheinigung}',111,null),
('unterlage','vaterschaft','Nachweis der Vaterschaft','familie','{Vaterschaftsanerkennung,Vaterschaftsfeststellung}',404,null),
('unterlage','vollmacht','Vollmacht','identitaet','{Bevollmächtigung,Betreuerausweis}',112,'nur wenn eine andere Person für dich handelt, Bedingung in hinweis'),
('unterlage','schulden','Nachweise über Schulden','einkommen','{Schuldenaufstellung,Ratenzahlungsvereinbarung}',211,null)
on conflict (facette, wert) do update set bezeichnung = excluded.bezeichnung, oberbegriff = excluded.oberbegriff,
  synonyme = excluded.synonyme, sort = excluded.sort, beschreibung = excluded.beschreibung;
