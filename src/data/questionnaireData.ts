import type { UserAnswers } from "@/context/QuestionnaireContext";
import { tr } from "@/i18n/LanguageContext";
import { ANLIEGEN_DEFS, THEMA_DEFS, anliegenOf, themaOf } from "@/questionnaire/anliegen";

/**
 * Der Fragebogen als ein einziges Modell. Seit dem Umbau nach dem
 * Facettenmodell (30. November 2026) beginnt er mit Thema und Anliegen und
 * fragt danach nur noch wenige kurze Angaben zur Person. Die Reihenfolge der
 * Fragen und die Regeln zum Überspringen stehen in src/questionnaire/flow.ts,
 * Themen und Anliegen mit ihrer Brücke zu den Tags in
 * src/questionnaire/anliegen.ts.
 *
 * Leitlinien: eine Entscheidung je Karte, Fragen mit höchstens sieben Wörtern,
 * höchstens sechs sichtbare Antworten (weitere hinter „Etwas anderes“),
 * Einzelauswahl als Regelfall, Mehrfachauswahl nur bei Haushalt und Leistungen.
 *
 * id     Stabile, sprachunabhängige Kennung. Bei Antworten zur Person ist sie
 *        zugleich der Matching-Tag in der Datenbank. Thema und Anliegen
 *        (Präfix Thema_ und Anliegen_) sind keine Tags, sie wirken über die
 *        Bedarfe und die Brückentabelle.
 * label  Deutscher Anzeigetext, zugleich Schlüssel für die Übersetzungen in
 *        src/i18n.
 */

export const AGE_GROUPS = ["U18", "18-24", "25-34", "35-49", "50-64", "65plus"] as const;
export type AgeGroup = (typeof AGE_GROUPS)[number];

export interface AnswerOption {
  id: string;
  label: string;
  /** Kurzform für Ergebnisseite und Zusammenfassung, wenn das Label allein nicht verständlich ist („Ja“) */
  summary?: string;
  /** Altersgruppen, für die die Option erscheint. Ohne Angabe für alle. */
  ages?: readonly AgeGroup[];
  /** Abweichender Anzeigetext für einzelne Altersgruppen */
  labelByAge?: Partial<Record<AgeGroup, string>>;
  /** Weitere Bedingung, unter der die Option erscheint */
  showIf?: (a: UserAnswers) => boolean;
  /** Schließt alle anderen Antworten dieser Frage aus und führt sofort weiter */
  exclusive?: boolean;
  /** Symbol (Name in QuestionnaireFeed) */
  icon?: string;
  /** Erscheint klein unter den Kacheln, etwa „Möchte ich nicht sagen“ */
  subtle?: boolean;
  /** Bleibt sichtbar, auch wenn weitere Antworten hinter „Etwas anderes“ liegen */
  pinned?: boolean;
  /** Eigene Darstellung, etwa der Notfallzugang auf der Themenkarte */
  variant?: "notfall";
  /** Zwischenüberschrift (derzeit ungenutzt) */
  group?: string;
}

export interface QuestionData {
  id: string;
  /** Fragetext, sofern questionFor nichts anderes liefert */
  question: string;
  /** Fragetext abhängig von Alter oder bisherigen Antworten */
  questionFor?: (a: UserAnswers) => string;
  /** Alle Texte, die questionFor liefern kann (für die Übersetzungsprüfung) */
  questionVariants?: string[];
  options: AnswerOption[];
  multiSelect?: boolean;
  maxSelections?: number;
  /** Darf übersprungen werden */
  optional?: boolean;
  /** Höchstzahl sichtbarer Antworten, weitere liegen hinter moreLabel */
  topCount?: number;
  /** Beschriftung des Zusatzes für weitere Antworten */
  moreLabel?: string;
  /** Reihenfolge nach Wahrscheinlichkeit für das bisherige Profil (Options-ids, nicht genannte folgen) */
  orderFor?: (a: UserAnswers) => string[];
  /** Vorausgewählte Antworten einer Mehrfachauswahl */
  defaultsFor?: (a: UserAnswers) => string[];
  /** Mehrfachauswahl, die als Einzelauswahl beginnt. Eine zweite Antwort gibt es über einen kleinen Zusatz. */
  singleFirst?: boolean;
}

/* ------------------------------------------------------------------ *
 * Hilfen
 * ------------------------------------------------------------------ */

const ADULT: readonly AgeGroup[] = ["18-24", "25-34", "35-49", "50-64", "65plus"];
const WORKING: readonly AgeGroup[] = ["18-24", "25-34", "35-49", "50-64"];
const YOUNG: readonly AgeGroup[] = ["U18", "18-24"];
const fromAge = (first: AgeGroup): AgeGroup[] => AGE_GROUPS.slice(AGE_GROUPS.indexOf(first)) as AgeGroup[];
const range = (first: AgeGroup, last: AgeGroup): AgeGroup[] =>
  AGE_GROUPS.slice(AGE_GROUPS.indexOf(first), AGE_GROUPS.indexOf(last) + 1) as AgeGroup[];

/** Altersgruppe aus den Antworten, null solange unbeantwortet. */
export const ageOf = (a: UserAnswers): AgeGroup | null => {
  const v = a.alter;
  const age = Array.isArray(v) ? v[0] : v;
  return age && (AGE_GROUPS as readonly string[]).includes(age) ? (age as AgeGroup) : null;
};

/** Wurde in einer Frage eine bestimmte Antwort gewählt? */
export const picked = (a: UserAnswers, questionId: string, optionId: string): boolean => {
  const v = a[questionId];
  return Array.isArray(v) ? v.includes(optionId) : v === optionId;
};
export const pickedAny = (a: UserAnswers, questionId: string, ids: string[]) => ids.some((id) => picked(a, questionId, id));

export const KINDER = ["Haushalt_Kinder_U6", "Haushalt_Kinder_6_17"];
export const hasChildren = (a: UserAnswers) => pickedAny(a, "haushalt", KINDER);
/** Kinder im Haushalt ohne Partnerin oder Partner */
export const isSingleParent = (a: UserAnswers) => hasChildren(a) && !picked(a, "haushalt", "Haushalt_Partner");

/* ------------------------------------------------------------------ *
 * Tätigkeiten
 * ------------------------------------------------------------------ */

interface ActivityDef {
  id: string;
  label: string;
  labelByAge?: Partial<Record<AgeGroup, string>>;
  ages: readonly AgeGroup[];
}

const ACTIVITIES: ActivityDef[] = [
  { id: "Schule", label: "Schule", ages: YOUNG },
  { id: "Ausbildung", label: "Ausbildung", ages: range("U18", "25-34") },
  { id: "Studium", label: "Studium", ages: ["18-24", "25-34"] },
  { id: "FSJ", label: "Freiwilligendienst (FSJ, FÖJ)", ages: YOUNG },
  { id: "Arbeiten", label: "Ich arbeite", ages: ADULT },
  { id: "Arbeitssuchend", label: "Arbeitssuchend", ages: WORKING },
  { id: "Gründung", label: "Ich gründe gerade", ages: WORKING },
  { id: "Selbstständig", label: "Selbstständig", ages: ADULT },
  { id: "Weiterbildung", label: "Weiterbildung oder Umschulung", ages: WORKING },
  { id: "Übergang", label: "Ich orientiere mich neu", ages: WORKING },
  { id: "Familie", label: "Elternzeit oder Kinder zu Hause", ages: WORKING },
  { id: "Pflege", label: "Ich pflege Angehörige", ages: ADULT },
  { id: "Rente", label: "In Rente", ages: ["50-64", "65plus"] },
  { id: "Erwerbsunfähig", label: "Kann wegen Krankheit nicht arbeiten", ages: ADULT },
  { id: "Sonstiges", label: "Nichts davon", ages: AGE_GROUPS },
];

/** Häufigste Tätigkeiten je Altersgruppe zuerst, die übrigen hinter „Etwas anderes“ */
const ACTIVITY_ORDER: Record<AgeGroup, string[]> = {
  U18: ["Schule", "Ausbildung", "FSJ", "Sonstiges"],
  "18-24": ["Ausbildung", "Studium", "Arbeiten", "Schule", "Arbeitssuchend", "Übergang"],
  "25-34": ["Arbeiten", "Studium", "Arbeitssuchend", "Familie", "Ausbildung", "Weiterbildung"],
  "35-49": ["Arbeiten", "Arbeitssuchend", "Familie", "Selbstständig", "Weiterbildung", "Erwerbsunfähig"],
  "50-64": ["Arbeiten", "Arbeitssuchend", "Erwerbsunfähig", "Rente", "Pflege", "Selbstständig"],
  "65plus": ["Rente", "Arbeiten", "Selbstständig", "Pflege", "Erwerbsunfähig", "Sonstiges"],
};

/** Gewählte Tätigkeiten in der gewählten Reihenfolge. */
export const chosenActivities = (a: UserAnswers): string[] => {
  const v = a.taetigkeit;
  const known = new Set(ACTIVITIES.map((d) => d.id));
  return (Array.isArray(v) ? v : v ? [v] : []).filter((id) => known.has(id));
};

const ageLabel = (def: { label: string; labelByAge?: Partial<Record<AgeGroup, string>> }, age: AgeGroup | null) =>
  (age && def.labelByAge?.[age]) || def.label;

/* ------------------------------------------------------------------ *
 * Leistungen: die fünf wahrscheinlichsten zuerst
 * ------------------------------------------------------------------ */

const NON_EU = ["Syrisch", "Ukrainisch", "Türkisch", "Drittstaat"];

function benefitOrder(a: UserAnswers): string[] {
  const acts = chosenActivities(a);
  const age = ageOf(a);
  const out: string[] = [];
  const push = (...ids: string[]) => ids.forEach((id) => { if (!out.includes(id)) out.push(id); });
  if (acts.includes("Studium") || acts.includes("Ausbildung")) push("Leistung_BAföG");
  if (age === "65plus" || acts.includes("Rente") || acts.includes("Erwerbsunfähig")) push("Leistung_Rente", "Leistung_Grundsicherung");
  if (acts.includes("Arbeitssuchend")) push("Leistung_ALG1", "Leistung_Bürgergeld");
  if (isSingleParent(a)) push("Leistung_Unterhaltsvorschuss");
  if (hasChildren(a)) push("Leistung_Kinderzuschlag");
  if (picked(a, "haushalt", "Haushalt_Schwanger") || picked(a, "haushalt", "Haushalt_Kinder_U6")) push("Leistung_Elterngeld");
  if (themaOf(a) === "Thema_Ankommen" || pickedAny(a, "staatsangehoerigkeit", NON_EU)) push("Leistung_AsylbLG");
  push(
    "Leistung_Bürgergeld", "Leistung_Wohngeld", "Leistung_ALG1", "Leistung_Grundsicherung", "Leistung_Rente",
    "Leistung_Kinderzuschlag", "Leistung_Unterhaltsvorschuss", "Leistung_Elterngeld", "Leistung_BAföG", "Leistung_AsylbLG",
  );
  return out;
}

/* ------------------------------------------------------------------ *
 * Fragen
 * ------------------------------------------------------------------ */

const KEINE_ANGABE: AnswerOption = { id: "KeineAngabe", label: "Möchte ich nicht sagen", subtle: true };

export const questionsMap: Record<string, QuestionData> = {
  /* Abschnitt Dein Anliegen */
  thema: {
    id: "thema",
    question: "Worum geht es?",
    topCount: 8,
    options: THEMA_DEFS.map((d) => ({
      id: d.id,
      label: d.label,
      icon: d.icon,
      variant: d.id === "Thema_Notfall" ? ("notfall" as const) : undefined,
    })),
  },
  anliegen: {
    id: "anliegen",
    question: "Was genau?",
    questionFor: (a) => (themaOf(a) === "Thema_Notfall" ? "Was brauchst du heute?" : "Was genau?"),
    questionVariants: ["Was genau?", "Was brauchst du heute?"],
    topCount: 8,
    options: ANLIEGEN_DEFS.map((d) => ({
      id: d.id,
      label: d.label,
      showIf: (a: UserAnswers) => {
        const t = themaOf(a);
        return !!t && d.themen.includes(t);
      },
    })),
  },
  staatsangehoerigkeit: {
    id: "staatsangehoerigkeit",
    question: "Welche Staatsangehörigkeit hast du?",
    options: [
      { id: "Ukrainisch", label: "Ukrainisch" },
      { id: "Syrisch", label: "Syrisch" },
      { id: "Türkisch", label: "Türkisch" },
      { id: "EU", label: "EU-Land" },
      { id: "Drittstaat", label: "Anderes Land" },
      { id: "Deutsch", label: "Deutsch" },
      KEINE_ANGABE,
    ],
  },

  /* Abschnitt Über dich */
  alter: {
    id: "alter",
    question: "Wie alt bist du?",
    options: [
      { id: "U18", label: "unter 18" },
      { id: "18-24", label: "18-24" },
      { id: "25-34", label: "25-34" },
      { id: "35-49", label: "35-49" },
      { id: "50-64", label: "50-64" },
      { id: "65plus", label: "über 65" },
    ],
  },
  taetigkeit: {
    id: "taetigkeit",
    question: "Was machst du gerade?",
    multiSelect: true,
    maxSelections: 2,
    singleFirst: true,
    topCount: 6,
    orderFor: (a) => ACTIVITY_ORDER[ageOf(a) ?? "25-34"],
    options: ACTIVITIES.map(({ id, label, labelByAge, ages }) => ({
      id, label, labelByAge, ages,
      // Manche Anliegen engen die Tätigkeit ein, etwa Geld für Ausbildung oder Studium
      showIf: (a: UserAnswers) => {
        const allowed = anliegenOf(a)?.activities;
        return !allowed || allowed.includes(id);
      },
    })),
  },

  /* Abschnitt Zuhause */
  haushalt: {
    id: "haushalt",
    question: "Wer lebt bei dir?",
    multiSelect: true,
    maxSelections: 4,
    defaultsFor: (a) => (anliegenOf(a)?.id === "Anliegen_KindKommt" ? ["Haushalt_Schwanger"] : []),
    options: [
      { id: "Haushalt_Allein", label: "Ich lebe allein", exclusive: true },
      { id: "Haushalt_Partner", label: "Partnerin oder Partner" },
      { id: "Haushalt_Kinder_U6", label: "Kind unter 6", summary: "Kind unter 6 Jahren", ages: WORKING },
      { id: "Haushalt_Kinder_6_17", label: "Kind von 6 bis 17", summary: "Kind von 6 bis 17 Jahren", ages: WORKING },
      { id: "Haushalt_Schwanger", label: "Ein Baby ist unterwegs", ages: range("18-24", "35-49") },
      { id: "Haushalt_Erwachsene", label: "Andere Erwachsene" },
    ],
  },
  wohnen_u18: {
    id: "wohnen_u18",
    question: "Wo wohnst du?",
    options: [
      { id: "Wohnen_Familie", label: "Bei meiner Familie" },
      { id: "Betreuung", label: "In Wohngruppe oder Heim" },
      { id: "Prekär", label: "Ohne festen Wohnort" },
    ],
  },

  /* Abschnitt Geld */
  einkommen: {
    id: "einkommen",
    question: "Reicht das Geld zum Leben?",
    options: [
      { id: "Finanzen_regelmäßig-gut", label: "Ja", summary: "Geld reicht" },
      { id: "Finanzen_regelmäßig-knapp", label: "Knapp", summary: "Geld ist knapp" },
      { id: "Finanzen_Prekär", label: "Nein", summary: "Geld reicht nicht" },
      KEINE_ANGABE,
    ],
  },
  wohnen: {
    id: "wohnen",
    question: "Wie wohnst du?",
    options: [
      { id: "Miete", label: "Zur Miete" },
      { id: "WG", label: "In einer WG", ages: WORKING },
      { id: "Wohnheim", label: "Im Wohnheim", ages: range("18-24", "35-49") },
      { id: "Wohnen_Familie", label: "Bei meiner Familie" },
      { id: "Eigentum", label: "Im Eigentum" },
      { id: "Heim", label: "Im Pflegeheim", ages: fromAge("50-64") },
      { id: "Prekär", label: "Ohne feste Wohnung" },
    ],
  },
  wohnen_ohne: {
    id: "wohnen_ohne",
    question: "Wo schläfst du gerade?",
    options: [
      { id: "Ohne_Bekannte", label: "Bei Freunden oder Bekannten" },
      { id: "Ohne_Not", label: "In einer Notunterkunft" },
      { id: "Ohne_Öffentlich", label: "Draußen" },
      { id: "Ohne_Fahrzeug", label: "Im Auto oder Wohnwagen" },
      { id: "Ohne_Nichts", label: "Nichts davon" },
    ],
  },
  leistungen: {
    id: "leistungen",
    question: "Bekommst du eine dieser Leistungen?",
    multiSelect: true,
    maxSelections: 4,
    topCount: 5,
    moreLabel: "Weitere Leistungen",
    orderFor: benefitOrder,
    options: [
      { id: "Leistung_Bürgergeld", label: "Bürgergeld" },
      { id: "Leistung_ALG1", label: "Arbeitslosengeld", ages: WORKING },
      { id: "Leistung_Wohngeld", label: "Wohngeld" },
      { id: "Leistung_Kinderzuschlag", label: "Kinderzuschlag", showIf: hasChildren },
      { id: "Leistung_Unterhaltsvorschuss", label: "Unterhaltsvorschuss", showIf: isSingleParent },
      { id: "Leistung_Elterngeld", label: "Elterngeld", showIf: (a) => pickedAny(a, "haushalt", ["Haushalt_Schwanger", "Haushalt_Kinder_U6"]) },
      { id: "Leistung_BAföG", label: "BAföG oder BAB", ages: range("18-24", "35-49") },
      { id: "Leistung_Rente", label: "Rente" },
      { id: "Leistung_Grundsicherung", label: "Grundsicherung oder Sozialhilfe" },
      { id: "Leistung_AsylbLG", label: "Asylbewerberleistungen" },
      { id: "Leistung_Keine", label: "Nein, nichts davon", summary: "Keine Leistungen", exclusive: true, pinned: true },
      { ...KEINE_ANGABE, exclusive: true },
    ],
  },

  /* Abschnitt Gesundheit */
  gesundheit: {
    id: "gesundheit",
    question: "Schränkt dich deine Gesundheit ein?",
    options: [
      { id: "Gesundheit_Ja", label: "Ja", summary: "Gesundheitlich eingeschränkt" },
      { id: "Beeinträchtigung_Nein", label: "Nein", summary: "Keine gesundheitliche Einschränkung" },
      KEINE_ANGABE,
    ],
  },
  gesundheit_art: {
    id: "gesundheit_art",
    question: "Welche Einschränkung?",
    options: [
      { id: "Beeinträchtigung_Körperlich", label: "Körperlich", summary: "Körperliche Einschränkung" },
      { id: "Beeinträchtigung_Psychisch", label: "Seelisch", summary: "Seelische Einschränkung" },
      { id: "Beeinträchtigung_Chronisch", label: "Chronische Krankheit" },
      { id: "Beeinträchtigung_Sinne", label: "Sehen oder Hören", summary: "Seh- oder Hörbehinderung" },
      KEINE_ANGABE,
    ],
  },
};

/** Arten der Beeinträchtigung */
export const IMPAIRMENT_IDS = ["Beeinträchtigung_Körperlich", "Beeinträchtigung_Psychisch", "Beeinträchtigung_Chronisch", "Beeinträchtigung_Sinne"];
export function hasImpairment(a: UserAnswers): boolean {
  return pickedAny(a, "gesundheit_art", IMPAIRMENT_IDS);
}

/** Antworten, die keine Datenbank-Tags sind (Thema, Anliegen, Ja bei Gesundheit) */
export const QUESTIONNAIRE_ONLY_IDS = new Set<string>([
  ...THEMA_DEFS.map((d) => d.id),
  ...ANLIEGEN_DEFS.map((d) => d.id),
  "Gesundheit_Ja",
]);

/* ------------------------------------------------------------------ *
 * Zugriff
 * ------------------------------------------------------------------ */

export function getQuestionData(questionId: string): QuestionData | undefined {
  return questionsMap[questionId];
}

/** Alle Fragen, z. B. für Übersetzungsdateien und Tests. */
export const getAllQuestions = (): QuestionData[] => Object.values(questionsMap);

/** Antwortoption einer Frage anhand ihrer id. */
export function getOption(questionId: string, optionId: string): AnswerOption | undefined {
  return questionsMap[questionId]?.options.find((o) => o.id === optionId);
}

/** Optionen, die bei diesen Antworten angezeigt werden (Alter und Bedingungen), in Anzeigereihenfolge. */
export function getVisibleOptions(questionId: string, answers: UserAnswers): AnswerOption[] {
  const q = questionsMap[questionId];
  if (!q) return [];
  const age = ageOf(answers);
  const visible = q.options.filter((o) => (!o.ages || !age || o.ages.includes(age)) && (!o.showIf || o.showIf(answers)));
  const order = q.orderFor?.(answers);
  if (!order) return visible;
  const rank = (id: string) => {
    const i = order.indexOf(id);
    return i < 0 ? order.length : i;
  };
  // Stabile Sortierung: Genanntes nach Rang, der Rest in der Reihenfolge der Definition
  return visible.map((o, i) => ({ o, i })).sort((x, y) => rank(x.o.id) - rank(y.o.id) || x.i - y.i).map((x) => x.o);
}

/**
 * Aufteilung der sichtbaren Optionen für die Karte: Kacheln, weitere hinter
 * „Etwas anderes“, immer sichtbare und kleine Verweise darunter.
 */
export function splitOptions(questionId: string, answers: UserAnswers): {
  main: AnswerOption[]; more: AnswerOption[]; pinned: AnswerOption[]; subtle: AnswerOption[]; special: AnswerOption[];
} {
  const q = questionsMap[questionId];
  const visible = getVisibleOptions(questionId, answers);
  const subtle = visible.filter((o) => o.subtle);
  const special = visible.filter((o) => o.variant && !o.subtle);
  const pinned = visible.filter((o) => o.pinned && !o.subtle && !o.variant);
  const regular = visible.filter((o) => !o.subtle && !o.pinned && !o.variant);
  const top = q?.topCount ?? 6;
  // Lohnt sich das Aufklappen nicht (nur eine weitere Option), bleibt alles sichtbar
  const cut = regular.length > top + 1 ? top : regular.length;
  return { main: regular.slice(0, cut), more: regular.slice(cut), pinned, subtle, special };
}

/** Fragetext für diese Antworten, noch nicht übersetzt. */
export function getQuestionText(questionId: string, answers: UserAnswers = {}): string {
  const q = questionsMap[questionId];
  if (!q) return questionId;
  return q.questionFor?.(answers) ?? q.question;
}

/**
 * Anzeigetext einer Antwort, übersetzt. Mit Antworten wird die
 * altersgerechte Fassung gewählt. summary liefert die Kurzform für die
 * Ergebnisseite („Geld ist knapp“ statt „Knapp“).
 */
export function getOptionLabel(questionId: string, optionId: string, answers?: UserAnswers, opts: { summary?: boolean } = {}): string {
  const option = getOption(questionId, optionId);
  if (!option) return optionId;
  if (opts.summary && option.summary) return tr(option.summary);
  return tr(ageLabel(option, answers ? ageOf(answers) : null));
}

/** Alle deutschen Texte des Fragebogens, für die Übersetzungsprüfung. */
export function getAllQuestionnaireTexts(): string[] {
  const texts = new Set<string>();
  for (const q of getAllQuestions()) {
    texts.add(q.question);
    q.questionVariants?.forEach((t) => texts.add(t));
    if (q.moreLabel) texts.add(q.moreLabel);
    q.options.forEach((o) => {
      texts.add(o.label);
      if (o.summary) texts.add(o.summary);
      Object.values(o.labelByAge ?? {}).forEach((t) => texts.add(t));
      if (o.group) texts.add(o.group);
    });
  }
  return [...texts];
}
