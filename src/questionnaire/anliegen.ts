import type { UserAnswers } from "@/context/QuestionnaireContext";

/**
 * Themen und Anliegen des Fragebogens (Facettenmodell, November 2026).
 *
 * Der Fragebogen beginnt mit dem Thema (sechs Kacheln, Etwas anderes und der
 * Zugang „Ich brauche heute Hilfe“) und dem Anliegen innerhalb des Themas.
 * Jedes Anliegen setzt einen Bedarf als Hauptzweck (Werte wie in der Tabelle
 * public.vokabular, Facette bedarf) und bei Bedarf Nebenbedarfe, die halb
 * zählen. Das Ranking vergleicht sie mit den Spalten bedarf_primaer und
 * bedarf_sekundaer der Angebote.
 *
 * Bis das Ranking ganz auf Facetten umgestellt ist, übersetzt die
 * Brückentabelle jedes Anliegen zusätzlich in die bisherigen Tags (tags und
 * byActivity). So greifen auch die Tags, die heute in den Angeboten stehen.
 *
 * Felder eines Anliegens
 *   bedarf        Hauptzweck, zählt voll
 *   neben         Nebenbedarfe, zählen halb
 *   tags          Brücke zu bisherigen Tags mit Gewichtsfaktor
 *   byActivity    Brücke abhängig von der gewählten Tätigkeit
 *   implies       Antworten, die aus dem Anliegen folgen und deshalb nicht
 *                 gefragt werden. Sie erscheinen auf der Ergebnisseite als Annahme.
 *   activities    Tätigkeiten, die bei der Tätigkeitsfrage zur Auswahl stehen
 *   akut          Hilfe am selben Tag. Nach dem Alter endet der Fragebogen,
 *                 passende Angebote stehen ganz vorn.
 *   dringend      Kleinerer Vorrang für Angebote mit diesem Bedarf
 *   skipHealth    Die Gesundheitsfrage entfällt
 *   askNationality Die Staatsangehörigkeit wird gefragt
 *   quickExit     Zeigt die Schaltfläche zum schnellen Verlassen der Seite
 */

export type ThemaId =
  | "Thema_Geld" | "Thema_Wohnen" | "Thema_Arbeit" | "Thema_Familie"
  | "Thema_Gesundheit" | "Thema_Ankommen" | "Thema_Anderes" | "Thema_Notfall";

/** Werte der Facette Bedarf, wie in public.vokabular. */
export type BedarfId =
  | "geld" | "schulden" | "grundversorgung"
  | "notversorgung" | "wohnung_erhalten" | "wohnung_finden"
  | "arbeit" | "qualifizierung" | "gruendung" | "schule"
  | "schwangerschaft" | "kinderbetreuung" | "familie"
  | "psyche" | "gesundheit" | "behinderung" | "pflege" | "sucht"
  | "sprache" | "ankommen"
  | "behoerden" | "recht" | "kontakte" | "freizeit" | "engagement" | "gewaltschutz";

export const BEDARF_IDS: readonly BedarfId[] = [
  "geld", "schulden", "grundversorgung", "notversorgung", "wohnung_erhalten", "wohnung_finden",
  "arbeit", "qualifizierung", "gruendung", "schule", "schwangerschaft", "kinderbetreuung", "familie",
  "psyche", "gesundheit", "behinderung", "pflege", "sucht", "sprache", "ankommen",
  "behoerden", "recht", "kontakte", "freizeit", "engagement", "gewaltschutz",
];

/** Tag und Gewichtsfaktor (1 wie selbst angeklickt) */
export type Bridge = readonly [tag: string, factor: number];

export interface ThemaDef {
  id: ThemaId;
  label: string;
  /** Symbol aus lucide-react, siehe QuestionnaireFeed */
  icon: string;
  /** Bedarfe des Themas, für das Anliegen „Etwas anderes“ */
  bedarfe: BedarfId[];
}

export interface AnliegenDef {
  id: string;
  label: string;
  themen: ThemaId[];
  bedarf?: BedarfId;
  neben?: BedarfId[];
  tags?: Bridge[];
  byActivity?: Partial<Record<string, Bridge[]>>;
  implies?: Partial<Record<"taetigkeit" | "einkommen" | "wohnen" | "gesundheit", string | string[]>>;
  activities?: string[];
  akut?: boolean;
  dringend?: boolean;
  skipHealth?: boolean;
  askNationality?: boolean;
  quickExit?: boolean;
}

export const THEMA_DEFS: ThemaDef[] = [
  { id: "Thema_Geld", label: "Geld", icon: "wallet", bedarfe: ["geld", "schulden", "grundversorgung"] },
  { id: "Thema_Wohnen", label: "Wohnen", icon: "home", bedarfe: ["wohnung_erhalten", "wohnung_finden", "notversorgung"] },
  { id: "Thema_Arbeit", label: "Arbeit und Ausbildung", icon: "briefcase", bedarfe: ["arbeit", "qualifizierung", "gruendung", "schule"] },
  { id: "Thema_Familie", label: "Kinder und Familie", icon: "baby", bedarfe: ["familie", "kinderbetreuung", "schwangerschaft"] },
  { id: "Thema_Gesundheit", label: "Gesundheit und Pflege", icon: "heart", bedarfe: ["gesundheit", "psyche", "behinderung", "pflege", "sucht"] },
  { id: "Thema_Ankommen", label: "Ankommen in Deutschland", icon: "globe", bedarfe: ["ankommen", "sprache"] },
  { id: "Thema_Anderes", label: "Etwas anderes", icon: "more", bedarfe: ["behoerden", "recht", "kontakte", "freizeit", "engagement", "gewaltschutz"] },
  { id: "Thema_Notfall", label: "Ich brauche heute Hilfe", icon: "siren", bedarfe: ["notversorgung", "gewaltschutz", "psyche", "grundversorgung"] },
];

/* ------------------------------------------------------------------ *
 * Brücken je Tätigkeit
 * ------------------------------------------------------------------ */

/** Finanzielle Unterstützung in der jeweiligen Tätigkeit */
const FINANZ: Record<string, Bridge[]> = {
  Schule: [["Schule_Material", 1]],
  Ausbildung: [["Ausbildung_Finanzen", 1]],
  Studium: [["Studium_Finanzen", 1]],
  FSJ: [["FSJ_Finanzen", 1]],
  Arbeiten: [["Arbeiten_Vergütung", 1]],
  Gründung: [["Gründung_Finanzierung", 1]],
  Selbstständig: [["Selbstständig_Finanzierung", 1]],
  Arbeitssuchend: [["Arbeitssuche_Finanzen", 1]],
  Weiterbildung: [["Weiterbildung_Finanzen", 1]],
  Übergang: [["Übergang_Finanzen", 1]],
  Pflege: [["Pflege_Finanzierung", 1]],
  Familie: [["Familie_Finanzierung", 1]],
  Rente: [["Rente_Finanzen", 1]],
  Erwerbsunfähig: [["Erwerbsunfähig_Finanzen", 1]],
  Sonstiges: [["Sonstiges_Finanzen", 1]],
};

/** Psychische Unterstützung in der jeweiligen Tätigkeit */
const PSYCHE: Record<string, Bridge[]> = {
  Schule: [["Schule_Psyche", 1]],
  Studium: [["Studium_Psyche", 1]],
  Arbeitssuchend: [["Arbeitssuche_Psychisch", 1]],
  Pflege: [["Pflege_Psychisch", 1]],
  Familie: [["Familie_Psych", 1]],
  Arbeiten: [["Arbeiten_Gesundheit", 0.5]],
  Sonstiges: [["Sonstiges_Psyche", 1]],
};

/** Kontakte und Austausch in der jeweiligen Tätigkeit */
const SOZIAL: Record<string, Bridge[]> = {
  Rente: [["Rente_Sozial", 1]],
  Erwerbsunfähig: [["Erwerbsunfähig_Sozial", 1]],
  Studium: [["Studium_Austausch", 0.5]],
  Familie: [["Familie_Austausch", 0.5]],
  Pflege: [["Pflege_Austausch", 0.5]],
  Sonstiges: [["Sonstiges_Sozial", 1]],
};

/** Weiterbildung und Umschulung in der jeweiligen Tätigkeit */
const QUALI: Record<string, Bridge[]> = {
  Arbeiten: [["Arbeiten_Umschulung", 1], ["Arbeiten_Karriere", 0.5]],
  Arbeitssuchend: [["Arbeitssuche_Qualifizierung", 1]],
  Übergang: [["Übergang_Umschulung", 1]],
  Weiterbildung: [["Weiterbildung_Karriere", 1], ["Weiterbildung_Lernen", 1]],
  Erwerbsunfähig: [["Erwerbsunfähig_Weiterbildung", 1]],
  Selbstständig: [["Selbstständig_Weiterbildung", 1]],
  Rente: [["Rente_Weiterentwicklung", 1]],
  Familie: [["Übergang_Wiedereinstieg", 0.5]],
  FSJ: [["FSJ_Weiterbildung", 1]],
  Sonstiges: [["Sonstiges_Karriere", 1]],
};

/** Arbeit oder Ausbildungsplatz finden, je nach Tätigkeit */
const BEWERBUNG: Record<string, Bridge[]> = {
  Arbeitssuchend: [["Arbeitssuche_Bewerbung", 1], ["Arbeitssuche_Beratung", 0.5]],
  Übergang: [["Übergang_Bewerbung", 1], ["Übergang_Beratung", 0.5]],
  Schule: [["Übergang_Orientierung", 0.5]],
  Studium: [["Übergang_Orientierung", 0.5]],
  FSJ: [["Übergang_Orientierung", 0.5]],
  Ausbildung: [["Ausbildung_Perspektive", 1]],
  Arbeiten: [["Arbeiten_Jobwechsel", 1]],
  Familie: [["Übergang_Wiedereinstieg", 1]],
  Weiterbildung: [["Weiterbildung_Karriere", 0.5]],
  Erwerbsunfähig: [["Erwerbsunfähig_Weiterbildung", 0.5]],
  Sonstiges: [["Sonstiges_Orientierung", 1]],
};

/** Vereinbarkeit von Kindern mit der jeweiligen Tätigkeit */
const VEREINBARKEIT: Record<string, Bridge[]> = {
  Arbeiten: [["Arbeiten_Vereinbarkeit", 0.5]],
  Ausbildung: [["Ausbildung_Vereinbarkeit", 0.5]],
  Weiterbildung: [["Weiterbildung_Vereinbarkeit", 0.5]],
  Selbstständig: [["Selbstständig_Vereinbarkeit", 0.5]],
  Übergang: [["Übergang_Vereinbarkeit", 0.5]],
  Familie: [["Familie_Vereinbarkeit", 1]],
};

/** Faktor auf alle Brücken einer Tabelle */
const scaled = (table: Record<string, Bridge[]>, f: number): Record<string, Bridge[]> =>
  Object.fromEntries(Object.entries(table).map(([k, v]) => [k, v.map(([t, x]) => [t, x * f] as const)]));

/* ------------------------------------------------------------------ *
 * Anliegen je Thema
 * ------------------------------------------------------------------ */

export const ANLIEGEN_DEFS: AnliegenDef[] = [
  // Geld
  {
    id: "Anliegen_GeldReichtNicht", label: "Geld reicht nicht zum Leben", themen: ["Thema_Geld"],
    bedarf: "geld", neben: ["grundversorgung"],
    tags: [["Herausforderung_Finanzen", 1]], byActivity: scaled(FINANZ, 0.5),
    implies: { einkommen: "Finanzen_Prekär" },
  },
  {
    id: "Anliegen_Schulden", label: "Schulden oder Mahnungen", themen: ["Thema_Geld"],
    bedarf: "schulden", neben: ["geld"], tags: [["Herausforderung_Finanzen", 1]],
  },
  {
    id: "Anliegen_LeistungBeantragen", label: "Eine Leistung beantragen", themen: ["Thema_Geld"],
    bedarf: "geld", neben: ["behoerden"],
    tags: [["Herausforderung_Bürokratie", 1], ["Finanzen_Behörde", 1], ["Finanzen_Sozialleistung", 0.5]],
    byActivity: { Erwerbsunfähig: [["Erwerbsunfähig_Behörden", 1]] },
  },
  {
    id: "Anliegen_GeldBildung", label: "Geld für Ausbildung oder Studium", themen: ["Thema_Geld"],
    bedarf: "geld", neben: ["qualifizierung"], byActivity: FINANZ,
    activities: ["Schule", "Ausbildung", "Studium", "Weiterbildung", "Übergang", "FSJ"],
  },
  {
    id: "Anliegen_Geld_Anderes", label: "Etwas anderes", themen: ["Thema_Geld"],
    neben: ["geld", "schulden"], tags: [["Herausforderung_Finanzen", 0.5]],
  },

  // Wohnen
  {
    id: "Anliegen_KeinSchlafplatz", label: "Heute kein Schlafplatz", themen: ["Thema_Wohnen"],
    bedarf: "notversorgung", neben: ["wohnung_finden"], akut: true,
    tags: [["Ohne_Öffentlich", 1], ["Ohne_Not", 1]], implies: { wohnen: "Prekär", einkommen: "Finanzen_Prekär" },
  },
  {
    id: "Anliegen_Kuendigung", label: "Kündigung oder Räumung", themen: ["Thema_Wohnen"],
    bedarf: "wohnung_erhalten", neben: ["recht"], dringend: true, implies: { wohnen: "Miete" },
  },
  {
    id: "Anliegen_Mietschulden", label: "Mietschulden oder zu teuer", themen: ["Thema_Wohnen"],
    bedarf: "wohnung_erhalten", neben: ["schulden", "geld"],
    tags: [["Herausforderung_Finanzen", 1]], implies: { wohnen: "Miete" },
  },
  { id: "Anliegen_WohnungFinden", label: "Wohnung finden", themen: ["Thema_Wohnen"], bedarf: "wohnung_finden" },
  { id: "Anliegen_Wohnen_Anderes", label: "Etwas anderes", themen: ["Thema_Wohnen"], neben: ["wohnung_erhalten", "wohnung_finden"] },

  // Arbeit und Ausbildung
  {
    id: "Anliegen_JobVerloren", label: "Job verloren", themen: ["Thema_Arbeit"],
    bedarf: "arbeit", neben: ["geld"],
    tags: [["Arbeitssuche_Beratung", 1], ["Arbeitssuche_Finanzen", 0.5]],
    implies: { taetigkeit: ["Arbeitssuchend"] },
  },
  {
    id: "Anliegen_JobFinden", label: "Job oder Ausbildung finden", themen: ["Thema_Arbeit"],
    bedarf: "arbeit", neben: ["qualifizierung"], byActivity: BEWERBUNG,
  },
  {
    id: "Anliegen_Weiterbildung", label: "Weiterbildung oder Umschulung", themen: ["Thema_Arbeit"],
    bedarf: "qualifizierung", byActivity: QUALI,
  },
  {
    id: "Anliegen_AergerJob", label: "Ärger in Job oder Ausbildung", themen: ["Thema_Arbeit"],
    bedarf: "arbeit", neben: ["recht", "psyche"],
    byActivity: {
      Arbeiten: [["Arbeiten_Arbeitsklima", 1]],
      Ausbildung: [["Ausbildung_Miteinander", 1]],
      FSJ: [["FSJ_Anerkennung", 0.5]],
      Selbstständig: [["Selbstständig_RechtSteuern", 0.5]],
    },
    activities: ["Arbeiten", "Ausbildung", "FSJ", "Selbstständig", "Weiterbildung", "Sonstiges"],
  },
  {
    id: "Anliegen_Gruendung", label: "Selbstständig machen", themen: ["Thema_Arbeit"],
    bedarf: "gruendung",
    tags: [["Wunsch_Gründung", 1], ["Gründung_Beratung", 1], ["Gründung_Finanzierung", 0.5], ["Gründung_Businessplan", 0.5]],
    implies: { taetigkeit: ["Gründung"] },
  },
  {
    id: "Anliegen_Schule", label: "Schule und Lernen", themen: ["Thema_Arbeit", "Thema_Familie"],
    bedarf: "schule", tags: [["Herausforderung_Schule", 1], ["Schule_Lernschwierigkeit", 0.5]],
    byActivity: { Ausbildung: [["Ausbildung_Berufsschule", 1]] },
  },
  { id: "Anliegen_Arbeit_Anderes", label: "Etwas anderes", themen: ["Thema_Arbeit"], neben: ["arbeit", "qualifizierung"] },

  // Kinder und Familie
  {
    id: "Anliegen_KindKommt", label: "Ein Kind kommt", themen: ["Thema_Familie"],
    bedarf: "schwangerschaft", neben: ["geld"], tags: [["Haushalt_Schwanger", 1]],
  },
  {
    id: "Anliegen_Kinderbetreuung", label: "Kinderbetreuung", themen: ["Thema_Familie"],
    bedarf: "kinderbetreuung", neben: ["familie"],
    tags: [["Herausforderung_Kinder", 1], ["Herausforderung_Vereinbarkeit", 0.5]], byActivity: VEREINBARKEIT,
  },
  {
    id: "Anliegen_Erziehung", label: "Erziehung und Familienalltag", themen: ["Thema_Familie"],
    bedarf: "familie", neben: ["psyche"],
    tags: [["Familie_Angebote", 1], ["Familie_Austausch", 0.5], ["Herausforderung_Kinder", 0.5]],
  },
  {
    id: "Anliegen_Trennung", label: "Trennung oder Scheidung", themen: ["Thema_Familie"],
    bedarf: "familie", neben: ["recht", "geld"], tags: [["Familie_Psych", 0.5], ["Familie_Angebote", 0.5]],
  },
  {
    id: "Anliegen_GeldFamilie", label: "Geld für die Familie", themen: ["Thema_Familie"],
    bedarf: "geld", neben: ["familie"],
    tags: [["Familie_Finanzierung", 1], ["Finanzen_Familie", 1], ["Herausforderung_Finanzen", 0.5]],
  },
  { id: "Anliegen_Familie_Anderes", label: "Etwas anderes", themen: ["Thema_Familie"], neben: ["familie", "kinderbetreuung"] },

  // Gesundheit und Pflege
  {
    id: "Anliegen_Psyche", label: "Seelisch belastet", themen: ["Thema_Gesundheit"],
    bedarf: "psyche", tags: [["Herausforderung_Psyche", 1]], byActivity: PSYCHE, skipHealth: true,
  },
  {
    id: "Anliegen_Krankheit", label: "Krankheit oder Behinderung", themen: ["Thema_Gesundheit"],
    bedarf: "gesundheit", neben: ["behinderung"], tags: [["Herausforderung_Gesundheit", 1]],
    byActivity: {
      Arbeiten: [["Arbeiten_Gesundheit", 1]],
      Erwerbsunfähig: [["Erwerbsunfähig_Gesundheit", 1]],
      Rente: [["Rente_Gesundheit", 1]],
    },
    implies: { gesundheit: "Gesundheit_Ja" },
  },
  {
    id: "Anliegen_Pflege", label: "Angehörige pflegen", themen: ["Thema_Gesundheit"],
    bedarf: "pflege",
    tags: [["Pflege", 1], ["Herausforderung_Pflege", 1], ["Pflege_Informationen", 0.5], ["Pflege_Beratung", 0.5]],
  },
  {
    id: "Anliegen_Sucht", label: "Sucht, Alkohol, Drogen", themen: ["Thema_Gesundheit"],
    bedarf: "sucht", neben: ["psyche"],
    tags: [["Herausforderung_Psyche", 0.5], ["Herausforderung_Gesundheit", 0.5]], skipHealth: true,
  },
  { id: "Anliegen_Gesundheit_Anderes", label: "Etwas anderes", themen: ["Thema_Gesundheit"], neben: ["gesundheit", "behinderung"] },

  // Ankommen in Deutschland
  {
    id: "Anliegen_NeuAngekommen", label: "Neu in Deutschland", themen: ["Thema_Ankommen"],
    bedarf: "ankommen", neben: ["sprache", "behoerden"], tags: [["Herausforderung_Deutschland", 1]], askNationality: true,
  },
  {
    id: "Anliegen_Deutsch", label: "Deutsch lernen", themen: ["Thema_Ankommen"],
    bedarf: "sprache", neben: ["ankommen"], tags: [["Herausforderung_Deutschland", 0.5], ["Wunsch_Lernen", 0.5]],
  },
  {
    id: "Anliegen_Aufenthalt", label: "Aufenthalt und Papiere", themen: ["Thema_Ankommen"],
    bedarf: "ankommen", neben: ["recht", "behoerden"],
    tags: [["Herausforderung_Deutschland", 1], ["Herausforderung_Bürokratie", 0.5]], askNationality: true,
  },
  {
    id: "Anliegen_Anerkennung", label: "Abschluss anerkennen lassen", themen: ["Thema_Ankommen"],
    bedarf: "qualifizierung", neben: ["ankommen"],
    tags: [["Herausforderung_Deutschland", 0.5], ["Weiterbildung_Karriere", 0.5]],
  },
  {
    id: "Anliegen_Ankommen_Anderes", label: "Etwas anderes", themen: ["Thema_Ankommen"],
    neben: ["ankommen", "sprache"], tags: [["Herausforderung_Deutschland", 0.5]],
  },

  // Etwas anderes
  {
    id: "Anliegen_Behoerden", label: "Behörden und Anträge", themen: ["Thema_Anderes"],
    bedarf: "behoerden", tags: [["Herausforderung_Bürokratie", 1]],
    byActivity: { Erwerbsunfähig: [["Erwerbsunfähig_Behörden", 1]] },
  },
  {
    id: "Anliegen_Einsam", label: "Einsamkeit und Kontakte", themen: ["Thema_Anderes"],
    bedarf: "kontakte", tags: [["Herausforderung_Einsam", 1], ["Wunsch_Sozial", 0.5]], byActivity: SOZIAL,
  },
  {
    id: "Anliegen_Freizeit", label: "Freizeit und Kultur", themen: ["Thema_Anderes"],
    bedarf: "freizeit", tags: [["Wunsch_Kultur", 1], ["Herausforderung_Freizeit", 0.5]],
    byActivity: { Rente: [["Rente_Weiterentwicklung", 0.5]] },
  },
  {
    id: "Anliegen_Engagement", label: "Ehrenamt und Engagement", themen: ["Thema_Anderes"],
    bedarf: "engagement", tags: [["Wunsch_Ehrenamt", 1]], byActivity: { Rente: [["Rente_Ehrenamt", 1]] },
  },
  { id: "Anliegen_Recht", label: "Rechtliche Fragen", themen: ["Thema_Anderes"], bedarf: "recht" },
  {
    id: "Anliegen_Gewalt", label: "Gewalt erlebt", themen: ["Thema_Anderes"],
    bedarf: "gewaltschutz", neben: ["psyche"], dringend: true, quickExit: true,
  },
  {
    id: "Anliegen_Beratung", label: "Allgemeine Beratung", themen: ["Thema_Anderes"],
    bedarf: "behoerden", neben: ["geld"], tags: [["Wunsch_Beratung", 1]],
  },

  // Ich brauche heute Hilfe
  {
    id: "Anliegen_Notfall_Schlafplatz", label: "Einen Schlafplatz", themen: ["Thema_Notfall"],
    bedarf: "notversorgung", neben: ["grundversorgung"], akut: true,
    tags: [["Ohne_Öffentlich", 1], ["Ohne_Not", 1]], implies: { wohnen: "Prekär", einkommen: "Finanzen_Prekär" },
  },
  {
    id: "Anliegen_Notfall_Gewalt", label: "Schutz vor Gewalt", themen: ["Thema_Notfall"],
    bedarf: "gewaltschutz", akut: true, quickExit: true,
  },
  {
    id: "Anliegen_Notfall_Krise", label: "Hilfe in einer Krise", themen: ["Thema_Notfall"],
    bedarf: "psyche", akut: true, tags: [["Herausforderung_Psyche", 1]],
  },
  {
    id: "Anliegen_Notfall_Essen", label: "Essen oder Kleidung", themen: ["Thema_Notfall"],
    bedarf: "grundversorgung", neben: ["notversorgung"], akut: true, tags: [["Herausforderung_Finanzen", 0.5]],
    implies: { einkommen: "Finanzen_Prekär" },
  },
];

export const ANLIEGEN_BY_ID: Readonly<Record<string, AnliegenDef>> = Object.fromEntries(ANLIEGEN_DEFS.map((d) => [d.id, d]));

/* ------------------------------------------------------------------ *
 * Zugriff
 * ------------------------------------------------------------------ */

const single = (a: UserAnswers, questionId: string): string | undefined => {
  const v = a[questionId];
  return Array.isArray(v) ? v[0] : v || undefined;
};

/** Gewähltes Thema oder undefined */
export const themaOf = (a: UserAnswers): ThemaId | undefined => {
  const t = single(a, "thema");
  return THEMA_DEFS.some((d) => d.id === t) ? (t as ThemaId) : undefined;
};

/** Gewähltes Anliegen, nur wenn es zum gewählten Thema gehört */
export const anliegenOf = (a: UserAnswers): AnliegenDef | undefined => {
  const def = ANLIEGEN_BY_ID[single(a, "anliegen") ?? ""];
  const thema = themaOf(a);
  return def && thema && def.themen.includes(thema) ? def : undefined;
};

/** Hilfe am selben Tag gewählt (Notfall oder heute kein Schlafplatz) */
export const isAkut = (a: UserAnswers): boolean => anliegenOf(a)?.akut === true;

/** Bedarfe des Anliegens: Hauptzweck mit Faktor 1, Nebenbedarfe mit 0,5. „Etwas anderes“ nutzt die Nebenbedarfe. */
export function bedarfeOf(def: AnliegenDef | undefined): { bedarf: BedarfId; factor: number }[] {
  if (!def) return [];
  const out: { bedarf: BedarfId; factor: number }[] = [];
  if (def.bedarf) out.push({ bedarf: def.bedarf, factor: 1 });
  (def.neben ?? []).forEach((b) => { if (b !== def.bedarf) out.push({ bedarf: b, factor: 0.5 }); });
  return out;
}

/** Pseudo-Tag für den Hauptzweck eines Angebots */
export const bedarfTag = (b: string) => `Bedarf_${b}`;
/** Pseudo-Tag für einen Nebenbedarf eines Angebots */
export const nebenTag = (b: string) => `BedarfNeben_${b}`;
