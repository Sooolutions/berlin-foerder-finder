/**
 * Prüft die Filter- und Ranking-Logik der Ergebnisseite an festen Beispielen.
 *   npx tsx scripts/check-matching.ts
 *
 * Jeder Fall beschreibt eine Antwortkombination und erwartete Ein- oder
 * Ausschlüsse. Die Beispielangebote sind künstlich, bilden aber typische
 * Tag-Muster und Bedarfe (bedarf_primaer, bedarf_sekundaer) aus der Tabelle
 * funding nach. Die Antworten folgen dem Fragebogen nach dem Facettenmodell
 * (30. November 2026) und laufen wie auf der Ergebnisseite durch
 * getActiveAnswers, damit Annahmen aus dem Anliegen wirken.
 */
import type { UserAnswers } from "../src/context/QuestionnaireContext";
import {
  arrangeResults, buildReasonGroups, countAdditionalBenefits, diversify, extractSelections, getActiveAnswers, rankFundings,
} from "../src/utils/answerMappingUtils";

type F = {
  id: string; title: string; tags: string[]; min_age?: number | null; max_age?: number | null; district?: string[] | null;
  benefit_type?: string | null; requires_benefits?: string[] | null; bedarf_primaer?: string | null; bedarf_sekundaer?: string[] | null;
};
const ALL_AGES = ["U18", "18-24", "25-34", "35-49", "50-64", "65plus"];
const ADULT = ["18-24", "25-34", "35-49", "50-64", "65plus"];

const offers: F[] = [
  { id: "bafoeg", title: "BAföG-Beratung", tags: ["18-24", "25-34", "35-49", "Studium", "Studium_Finanzen", "Finanzen_Sozialleistung"], bedarf_primaer: "geld", bedarf_sekundaer: ["qualifizierung"] },
  { id: "stud-austausch", title: "Buddyprogramm Hochschule", tags: ["18-24", "25-34", "Studium", "Studium_Austausch", "Wunsch_Sozial"], bedarf_primaer: "kontakte" },
  { id: "stud-psyche", title: "Psychologische Beratung Studierendenwerk", tags: ["18-24", "25-34", "Studium", "Studium_Psyche", "Herausforderung_Psyche"], bedarf_primaer: "psyche" },
  { id: "krisendienst", title: "Berliner Krisendienst", tags: [...ALL_AGES, "Herausforderung_Psyche", "Sonstiges", "Sonstiges_Psyche"], bedarf_primaer: "psyche" },
  { id: "senioren-einsam", title: "Besuchsdienst Senioren", tags: ["65plus", "Rente", "Rente_Sozial", "Herausforderung_Einsam", "Wunsch_Sozial"], bedarf_primaer: "kontakte" },
  { id: "rente-alle", title: "Seniorentreff offen für alle", tags: [...ALL_AGES, "Rente", "Rente_Sozial", "Herausforderung_Einsam", "Wunsch_Sozial"], bedarf_primaer: "kontakte" },
  { id: "jobcenter", title: "Jobcenter Leistungen", tags: [...ADULT, "Arbeitssuchend", "Arbeitssuche_Beratung", "Finanzen_Sozialleistung"], bedarf_primaer: "arbeit", bedarf_sekundaer: ["geld"] },
  { id: "integration", title: "Integrationskurs", tags: [...ADULT, "Drittstaat", "Syrisch", "Ukrainisch", "Herausforderung_Deutschland", "Wunsch_Lernen"], bedarf_primaer: "sprache", bedarf_sekundaer: ["ankommen"] },
  { id: "migrationsberatung", title: "Migrationsberatung", tags: [...ADULT, "Drittstaat", "Herausforderung_Deutschland", "Herausforderung_Bürokratie"], bedarf_primaer: "ankommen", bedarf_sekundaer: ["behoerden"] },
  { id: "mehrsprachig", title: "Mieterberatung mehrsprachig", tags: [...ADULT, "Drittstaat", "Miete", "WG", "Wunsch_Beratung"], bedarf_primaer: "wohnung_erhalten" },
  { id: "mieterberatung", title: "Kostenlose Mieterberatung", tags: [...ADULT, "Miete", "Herausforderung_Finanzen"], bedarf_primaer: "wohnung_erhalten", bedarf_sekundaer: ["recht"] },
  { id: "wohnheim", title: "Studentenwohnheim", tags: ["18-24", "25-34", "Studium", "Wohnheim", "WG"], bedarf_primaer: "wohnung_finden" },
  { id: "eigentum", title: "Eigenheimförderung", tags: ["25-34", "35-49", "Eigentum", "Familie_Finanzierung"], bedarf_primaer: "geld" },
  { id: "eltern", title: "Familienzentrum", tags: [...ADULT, "Familie", "Familie_Angebote", "Herausforderung_Kinder"], bedarf_primaer: "familie" },
  { id: "kita", title: "Kita-Gutschein", tags: [...ADULT, "Familie", "Haushalt_Kinder_U6", "Familie_Vereinbarkeit", "Herausforderung_Kinder"], bedarf_primaer: "kinderbetreuung" },
  { id: "inklusion-koerper", title: "Mobilitätshilfe", tags: [...ALL_AGES, "Beeinträchtigung_Körperlich", "Gesundheit_Unterstützung"], bedarf_primaer: "behinderung" },
  { id: "schule-nachhilfe", title: "Kostenlose Nachhilfe", tags: ["U18", "Schule", "Schule_Lernschwierigkeit", "Herausforderung_Schule"], bedarf_primaer: "schule" },
  { id: "allg-beratung", title: "Allgemeine Sozialberatung", tags: [...ALL_AGES, "Wunsch_Beratung", "Herausforderung_Bürokratie"], bedarf_primaer: "behoerden", bedarf_sekundaer: ["geld"] },
  { id: "senioren-beratung", title: "Seniorenberatung", tags: ["65plus", "Wunsch_Beratung"], bedarf_primaer: "pflege" },
  { id: "amt-mitte", title: "Amt für Soziales Mitte", tags: [...ADULT, "Finanzen_Sozialleistung", "Studium"], district: ["Mitte"], bedarf_primaer: "geld" },
  { id: "amt-pankow", title: "Amt für Soziales Pankow", tags: [...ADULT, "Finanzen_Sozialleistung", "Studium"], district: ["Pankow"], bedarf_primaer: "geld" },
  { id: "minmax", title: "Jugendprogramm bis 25", tags: ["Studium", "Studium_Finanzen"], min_age: 14, max_age: 25, bedarf_primaer: "geld" },
  { id: "schwangerschaft", title: "Schwangerschaftsberatung", tags: [...ADULT, "Familie", "Familie_Angebote", "Haushalt_Schwanger"], bedarf_primaer: "schwangerschaft" },
  { id: "alleinerziehend-netz", title: "Netzwerk Alleinerziehende", tags: [...ADULT, "Familie", "Haushalt_Alleinerziehend"], bedarf_primaer: "familie" },
  { id: "schulden", title: "Schuldnerberatung", tags: [...ADULT, "Herausforderung_Finanzen"], bedarf_primaer: "schulden", bedarf_sekundaer: ["geld"] },
  { id: "frauenhaus", title: "Frauenhaus Berlin", tags: [...ADULT, "Herausforderung_Sozial"], bedarf_primaer: "gewaltschutz" },
  { id: "tafel", title: "Lebensmittelausgabe der Tafel", tags: [...ADULT, "Finanzen_Prekär", "Herausforderung_Finanzen"], bedarf_primaer: "grundversorgung", bedarf_sekundaer: ["geld"] },
  // Leistungen: Angebote, die selbst eine Leistung sind oder eine voraussetzen
  { id: "kiz", title: "Kinderzuschlag", tags: [...ADULT, "Arbeiten", "Familie", "Finanzen_Sozialleistung"], benefit_type: "Leistung_Kinderzuschlag", bedarf_primaer: "geld", bedarf_sekundaer: ["familie"] },
  { id: "wohngeld", title: "Wohngeld", tags: [...ADULT, "Arbeiten", "Rente", "Finanzen_Sozialleistung", "Herausforderung_Finanzen"], benefit_type: "Leistung_Wohngeld", bedarf_primaer: "geld", bedarf_sekundaer: ["wohnung_erhalten"] },
  { id: "lastenzuschuss", title: "Wohngeld als Lastenzuschuss", tags: [...ADULT, "Eigentum", "Finanzen_Sozialleistung"], benefit_type: "Leistung_Wohngeld", bedarf_primaer: "geld" },
  { id: "uvs", title: "Unterhaltsvorschuss", tags: [...ADULT, "Familie", "Haushalt_Alleinerziehend", "Finanzen_Sozialleistung"], benefit_type: "Leistung_Unterhaltsvorschuss", bedarf_primaer: "geld", bedarf_sekundaer: ["familie"] },
  { id: "elterngeld", title: "Elterngeld", tags: [...ADULT, "Familie", "Haushalt_Schwanger", "Familie_Finanzierung"], benefit_type: "Leistung_Elterngeld", bedarf_primaer: "geld", bedarf_sekundaer: ["familie", "schwangerschaft"] },
  { id: "but", title: "Bildungs- und Teilhabepaket", tags: [...ALL_AGES, "Schule", "Schule_Material"], requires_benefits: ["Leistung_Bürgergeld", "Leistung_Wohngeld", "Leistung_Kinderzuschlag"], bedarf_primaer: "geld", bedarf_sekundaer: ["schule"] },
  { id: "kaeltehilfe", title: "Kältehilfe", tags: [...ADULT, "Prekär", "Ohne_Öffentlich", "Ohne_Not"], bedarf_primaer: "notversorgung" },
  { id: "wohnhilfe", title: "Ambulante Wohnhilfe", tags: [...ADULT, "Prekär", "Arbeitssuchend", "Arbeitssuche_Beratung", "Herausforderung_Bürokratie"], bedarf_primaer: "wohnung_erhalten", bedarf_sekundaer: ["notversorgung"] },
  { id: "nur-pflege", title: "Pflegekurs", tags: [...ADULT, "Pflege", "Pflege_Informationen"], bedarf_primaer: "pflege" },
  { id: "nur-arbeit", title: "Arbeitsrechtsberatung", tags: [...ADULT, "Arbeiten", "Arbeiten_Arbeitsklima"], bedarf_primaer: "arbeit", bedarf_sekundaer: ["recht"] },
];

// Häufige Tags im Bestand nachbilden, damit Seltenheit greift
for (let i = 0; i < 40; i++) offers.push({ id: `fueller-${i}`, title: `Füller ${i}`, tags: ["Wunsch_Sozial", "Finanzen_Sozialleistung", "Familie"] });

// Antworten im Fragebogen nach dem Facettenmodell (Frage-ids aus questionnaireData.ts)
const student = {
  thema: "Thema_Gesundheit", anliegen: "Anliegen_Psyche", alter: "18-24", taetigkeit: ["Studium"],
  haushalt: ["Haushalt_Erwachsene"], einkommen: "Finanzen_regelmäßig-knapp", wohnen: "Wohnen_Familie", leistungen: ["Leistung_BAföG"],
};
const syrer = {
  thema: "Thema_Ankommen", anliegen: "Anliegen_NeuAngekommen", staatsangehoerigkeit: "Syrisch", alter: "25-34",
  taetigkeit: ["Arbeitssuchend"], haushalt: ["Haushalt_Partner", "Haushalt_Kinder_6_17"], einkommen: "Finanzen_Prekär",
  wohnen: "Miete", leistungen: ["Leistung_Bürgergeld"], gesundheit: "Beeinträchtigung_Nein",
};
const schuelerStark = {
  thema: "Thema_Arbeit", anliegen: "Anliegen_Schule", alter: "U18", taetigkeit: ["Schule"], wohnen_u18: "Wohnen_Familie",
  gesundheit: "Gesundheit_Ja", gesundheit_art: "Beeinträchtigung_Körperlich",
};
const rentnerin = {
  thema: "Thema_Anderes", anliegen: "Anliegen_Einsam", alter: "65plus", taetigkeit: ["Rente"], haushalt: ["Haushalt_Allein"],
  einkommen: "Finanzen_regelmäßig-gut", gesundheit: "Beeinträchtigung_Nein",
};
const leer = {
  thema: "Thema_Anderes", anliegen: "Anliegen_Engagement", alter: "18-24", taetigkeit: ["Sonstiges"], haushalt: ["Haushalt_Allein"],
  einkommen: "Finanzen_regelmäßig-gut", gesundheit: "Beeinträchtigung_Nein",
};
const schwangere = {
  thema: "Thema_Familie", anliegen: "Anliegen_KindKommt", alter: "18-24", taetigkeit: ["Übergang"], haushalt: ["Haushalt_Schwanger"],
  einkommen: "Finanzen_Prekär", wohnen: "Wohnen_Familie", leistungen: ["Leistung_Keine"], gesundheit: "Beeinträchtigung_Nein",
};
const alleinerziehend = {
  thema: "Thema_Familie", anliegen: "Anliegen_Kinderbetreuung", alter: "25-34", taetigkeit: ["Arbeiten"], haushalt: ["Haushalt_Kinder_U6"],
  einkommen: "Finanzen_regelmäßig-knapp", wohnen: "Miete", leistungen: ["Leistung_Keine"], gesundheit: "Beeinträchtigung_Nein",
};
const paarMitKind = { ...alleinerziehend, haushalt: ["Haushalt_Partner", "Haushalt_Kinder_U6"] };

const errors: string[] = [];
const active = (answers: UserAnswers) => getActiveAnswers(answers);
const rank = (answers: UserAnswers) => rankFundings(offers, active(answers));
const ids = (answers: UserAnswers) => rank(answers).map((f) => f.id);
const expectIn = (name: string, list: string[], id: string) => { if (!list.includes(id)) errors.push(`${name}: ${id} fehlt`); };
const expectOut = (name: string, list: string[], id: string) => { if (list.includes(id)) errors.push(`${name}: ${id} darf nicht erscheinen`); };
const expectBefore = (name: string, list: string[], a: string, b: string) => {
  if (list.indexOf(a) < 0 || list.indexOf(b) < 0 || list.indexOf(a) > list.indexOf(b)) errors.push(`${name}: ${a} sollte vor ${b} stehen`);
};

// Studentin, seelisch belastet, wohnt bei den Eltern, bezieht BAföG
const s = ids(student);
if (s[0] !== "stud-psyche") errors.push(`Studentin: Psychologische Beratung für Studierende sollte zuerst stehen, Reihenfolge ${s.slice(0, 4).join(", ")}`);
expectIn("Studentin", s, "krisendienst");         // Bedarf Psyche, offen für alle
expectBefore("Studentin", s, "krisendienst", "stud-austausch");
expectIn("Studentin", s, "bafoeg");               // knappes Geld im Studium
expectIn("Studentin", s, "stud-austausch");       // anderes Studiums-Detail ist kein Widerspruch
expectIn("Studentin", s, "wohnheim");             // bei den Eltern wohnend, Wohnheim bleibt sichtbar
expectIn("Studentin", s, "jobcenter");            // andere Tätigkeit, aber Sozialleistung trifft
expectIn("Studentin", s, "minmax");
expectOut("Studentin", s, "senioren-einsam");     // Alters-Tag nur 65plus
expectOut("Studentin", s, "rente-alle");          // Rente ohne konkreten Bedarf
expectOut("Studentin", s, "integration");         // migrationsspezifisch
expectOut("Studentin", s, "eigentum");
expectBefore("Studentin", s, "stud-psyche", "fueller-0"); // seltener Tag vor häufigem
expectIn("Studentin", s, "schulden");             // knappes Geld bedeutet finanzielle Belastung

// Syrer, neu in Deutschland, arbeitssuchend, mit Schulkind
const y = ids(syrer);
expectIn("Syrer", y, "migrationsberatung");
expectIn("Syrer", y, "integration");
expectIn("Syrer", y, "jobcenter");
expectIn("Syrer", y, "mehrsprachig");
expectBefore("Syrer", y, "migrationsberatung", "jobcenter"); // Bedarf aus dem Anliegen vor der Tätigkeit
const reasonOf = (answers: UserAnswers, id: string) =>
  (rank(answers).find((f) => f.id === id) as { benefitReason?: string } | undefined)?.benefitReason;
if (reasonOf(syrer, "but") !== "voraussetzung") errors.push("Syrer: Bildungs- und Teilhabepaket sollte über Bürgergeld passen");
expectIn("Syrer", y, "but");                      // trotz anderer Tätigkeit (Schule)

// Schüler mit körperlicher Beeinträchtigung
const k = ids(schuelerStark);
if (k[0] !== "schule-nachhilfe") errors.push(`Schüler: Nachhilfe sollte zuerst stehen, Reihenfolge ${k.slice(0, 4).join(", ")}`);
expectIn("Schüler", k, "inklusion-koerper");
expectOut("Schüler", k, "bafoeg");
expectOut("Schüler", k, "minmax");                // min_age 14, aber Studium widerspricht Schule

// Rentnerin, einsam
const r = ids(rentnerin);
expectIn("Rentnerin", r, "senioren-einsam");
expectIn("Rentnerin", r, "rente-alle");
expectOut("Rentnerin", r, "stud-austausch");
expectOut("Rentnerin", r, "schule-nachhilfe");
expectOut("Rentnerin", r, "integration");         // ohne Thema Ankommen keine migrationsspezifischen Angebote

// Auffüllung: nur altersgerechte, allgemeine Anlaufstellen
const l = ids(leer);
expectIn("Auffüllung", l, "allg-beratung");
expectOut("Auffüllung", l, "senioren-beratung");

// Ableitungen aus Antwortkombinationen (src/questionnaire/derive.ts)
const sw = ids(schwangere);
expectIn("Schwangere", sw, "schwangerschaft");
if (sw[0] !== "schwangerschaft" && sw[0] !== "elterngeld") errors.push(`Schwangere: Schwangerschaftsberatung oder Elterngeld sollte zuerst stehen, Reihenfolge ${sw.slice(0, 4).join(", ")}`);
if (reasonOf(schwangere, "elterngeld") !== "zusaetzlich") errors.push("Schwangere: Elterngeld sollte als zusätzliche Leistung gelten");
const ae = ids(alleinerziehend);
expectIn("Alleinerziehend", ae, "alleinerziehend-netz"); // Kinder ohne Partner ergeben „alleinerziehend“
expectOut("Paar mit Kind", ids(paarMitKind), "alleinerziehend-netz");
const aeTop = diversify(rank(alleinerziehend).filter((f) => (f.relevanceScore ?? 0) > 0)).slice(0, 4).map((f) => f.id);
if (!aeTop.includes("kita")) errors.push(`Alleinerziehend mit Anliegen Kinderbetreuung: Kita-Gutschein fehlt unter den Top-Treffern (${aeTop.join(", ")})`);

// Leistungslogik (src/questionnaire/benefits.ts)
if (reasonOf(alleinerziehend, "kiz") !== "zusaetzlich") errors.push("Alleinerziehend: Kinderzuschlag sollte als zusätzliche Leistung gelten");
if (reasonOf(alleinerziehend, "wohngeld") !== "zusaetzlich") errors.push("Alleinerziehend: Wohngeld sollte als zusätzliche Leistung gelten");
if (reasonOf(alleinerziehend, "uvs") !== "zusaetzlich") errors.push("Alleinerziehend: Unterhaltsvorschuss sollte als zusätzliche Leistung gelten");
if (reasonOf(paarMitKind, "uvs") === "zusaetzlich") errors.push("Paar mit Kind: Unterhaltsvorschuss darf nicht als zusätzliche Leistung gelten");
expectOut("Alleinerziehend", ae, "lastenzuschuss");   // Lastenzuschuss nur für Eigentum, sie wohnt zur Miete
const aeGroups = buildReasonGroups(rank(alleinerziehend), active(alleinerziehend));
if (aeGroups[0]?.key !== "hint:zusaetzlich" || !aeGroups[0].fundings.some((f) => f.id === "kiz")) errors.push("Alleinerziehend: Zeile „vielleicht zusätzlich“ fehlt oder steht nicht vorn");
if (!aeGroups[1]?.key.startsWith("anliegen:")) errors.push(`Alleinerziehend: Zeile zum Anliegen sollte direkt nach den Leistungen stehen, steht ${aeGroups[1]?.key}`);
const buerger = { ...alleinerziehend, leistungen: ["Leistung_Bürgergeld"] };
if (reasonOf(buerger, "kiz") !== "ausgeschlossen") errors.push("Bürgergeld: Kinderzuschlag sollte als ausgeschlossen gelten");
const wohngeldBezug = { ...alleinerziehend, leistungen: ["Leistung_Wohngeld"] };
if (reasonOf(wohngeldBezug, "wohngeld") !== "bekommst") errors.push("Wohngeld im Bezug sollte herabgestuft werden");

// Annahmen aus dem Anliegen: Kündigung setzt Miete, Job verloren setzt arbeitssuchend
const kuendigung = { ...alleinerziehend, thema: "Thema_Wohnen", anliegen: "Anliegen_Kuendigung" };
const { wohnen: _w, ...kuendigungOhneWohnform } = kuendigung;
const ka = active(kuendigungOhneWohnform);
if (ka.wohnen !== "Miete") errors.push("Kündigung: Wohnform Miete sollte angenommen werden");
const kids = ids(kuendigungOhneWohnform);
if (kids[0] !== "mieterberatung") errors.push(`Kündigung: Mieterberatung sollte zuerst stehen, Reihenfolge ${kids.slice(0, 4).join(", ")}`);
expectOut("Kündigung", kids, "lastenzuschuss");
const jobWeg = { thema: "Thema_Arbeit", anliegen: "Anliegen_JobVerloren", alter: "35-49", haushalt: ["Haushalt_Allein"], einkommen: "Finanzen_regelmäßig-knapp", wohnen: "Miete", leistungen: ["Leistung_Keine"], gesundheit: "Beeinträchtigung_Nein" };
const ja = active(jobWeg);
if (JSON.stringify(ja.taetigkeit) !== JSON.stringify(["Arbeitssuchend"])) errors.push("Job verloren: Tätigkeit arbeitssuchend sollte angenommen werden");
if (!extractSelections(ja).some((x) => x.questionId === "taetigkeit" && x.assumed)) errors.push("Job verloren: Annahme ist in der Zusammenfassung nicht als Annahme markiert");
expectIn("Job verloren", ids(jobWeg), "jobcenter");

// Akute Wohnungslosigkeit: Notangebote vorn, das passendste zuerst
const obdachlos = {
  thema: "Thema_Wohnen", anliegen: "Anliegen_WohnungFinden", alter: "35-49", taetigkeit: ["Arbeitssuchend"], haushalt: ["Haushalt_Allein"],
  einkommen: "Finanzen_Prekär", wohnen: "Prekär", wohnen_ohne: "Ohne_Öffentlich", leistungen: ["Leistung_Keine"], gesundheit: "Beeinträchtigung_Nein",
};
const o = ids(obdachlos);
if (o[0] !== "kaeltehilfe") errors.push(`Obdachlos: Kältehilfe sollte zuerst stehen, Reihenfolge ${o.slice(0, 4).join(", ")}`);
expectBefore("Obdachlos", o, "wohnhilfe", "jobcenter");
// Heute kein Schlafplatz: nur Thema, Anliegen und Alter, trotzdem Kältehilfe zuerst
const heute = ids({ thema: "Thema_Notfall", anliegen: "Anliegen_Notfall_Schlafplatz", alter: "35-49" });
if (heute[0] !== "kaeltehilfe") errors.push(`Notfall Schlafplatz: Kältehilfe sollte zuerst stehen, Reihenfolge ${heute.slice(0, 4).join(", ")}`);
const gewalt = ids({ thema: "Thema_Notfall", anliegen: "Anliegen_Notfall_Gewalt", alter: "25-34" });
if (gewalt[0] !== "frauenhaus") errors.push(`Notfall Gewalt: Frauenhaus sollte zuerst stehen, Reihenfolge ${gewalt.slice(0, 4).join(", ")}`);
const essen = ids({ thema: "Thema_Notfall", anliegen: "Anliegen_Notfall_Essen", alter: "50-64" });
if (essen[0] !== "tafel") errors.push(`Notfall Essen: Tafel sollte zuerst stehen, Reihenfolge ${essen.slice(0, 4).join(", ")}`);

// Bedarf als Nebenbedarf zählt halb: Anliegen Schulden, Schuldnerberatung vor Angeboten mit Geld als Hauptzweck
const schuldenFall = { thema: "Thema_Geld", anliegen: "Anliegen_Schulden", alter: "35-49", taetigkeit: ["Arbeiten"], haushalt: ["Haushalt_Allein"], einkommen: "Finanzen_regelmäßig-knapp", wohnen: "Miete", leistungen: ["Leistung_Keine"], gesundheit: "Beeinträchtigung_Nein" };
const sf = ids(schuldenFall);
if (sf[0] !== "schulden") errors.push(`Schulden: Schuldnerberatung sollte zuerst stehen, Reihenfolge ${sf.slice(0, 4).join(", ")}`);

// Zwei Tätigkeiten sind Alternativen: Ein Angebot für nur eine davon verliert nichts
const zwei = {
  thema: "Thema_Anderes", anliegen: "Anliegen_Engagement", alter: "35-49", taetigkeit: ["Arbeiten", "Pflege"], haushalt: ["Haushalt_Allein"],
  einkommen: "Finanzen_regelmäßig-gut", gesundheit: "Beeinträchtigung_Nein",
};
const scores = new Map(rank(zwei).map((f) => [f.id, f.relevanceScore ?? 0]));
const sp = scores.get("nur-pflege") ?? 0, sa = scores.get("nur-arbeit") ?? 0;
if (!sp || !sa || Math.abs(sp - sa) > 5) errors.push(`Zwei Tätigkeiten: Pflege ${sp} und Arbeit ${sa} sollten ähnlich zählen`);

// Vielfalt: zwei Bezirksvarianten stehen nicht direkt hintereinander
const d = diversify([{ title: "Amt für Soziales Mitte" }, { title: "Amt für Soziales Pankow" }, { title: "BAföG-Beratung" }]);
if (d[1].title !== "BAföG-Beratung") errors.push("Vielfalt: Bezirksvariante wurde nicht nach hinten gestellt");

// Zeilen: kein Angebot doppelt
const groups = buildReasonGroups(rank(student), active(student));
const placed = groups.flatMap((g) => g.fundings.map((f) => f.id));
if (new Set(placed).size !== placed.length) errors.push("Zeilen: Angebot mehrfach einsortiert");

// Anordnung der Ergebnisseite (arrangeResults), die auch die Zwischenrückmeldung
// im Fragebogen zählt: jedes Angebot genau einmal, Top-Treffer vorn
for (const [name, a] of [["Student", student], ["Alleinerziehend", alleinerziehend]] as const) {
  const arr = arrangeResults(rank(a), active(a));
  const list = arr.ordered.map((f) => f.id);
  if (new Set(list).size !== list.length) errors.push(`${name}: arrangeResults zählt ein Angebot doppelt`);
  if (arr.top.some((f, i) => list[i] !== f.id)) errors.push(`${name}: arrangeResults stellt die Top-Treffer nicht vorn`);
}
// Rückmeldung im Fragebogen: Kinderzuschlag, Wohngeld und Unterhaltsvorschuss zählen als zusätzliche Leistungen
const aeExtra = countAdditionalBenefits(rank(alleinerziehend));
if (aeExtra < 3) errors.push(`Alleinerziehend: Rückmeldung zählt ${aeExtra} statt mindestens 3 zusätzliche Leistungen`);
// Vor dem Abschnitt Geld ist die Leistungsfrage offen, dann gibt es keine Kandidaten
const { leistungen: _offen, ...aeVorGeld } = alleinerziehend;
if (countAdditionalBenefits(rankFundings(offers, aeVorGeld)) !== 0) errors.push("Alleinerziehend vor dem Abschnitt Geld: Rückmeldung nennt schon zusätzliche Leistungen");

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log("OK: Matching-Beispiele bestanden.");
