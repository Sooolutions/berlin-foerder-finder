import type { UserAnswers } from "@/context/QuestionnaireContext";
import { ageOf, getQuestionData, getVisibleOptions, picked } from "@/data/questionnaireData";
import { anliegenOf, isAkut, themaOf } from "@/questionnaire/anliegen";

/**
 * Fragenverlauf als Beschreibung statt als Verzweigungslogik.
 *
 * Der Verlauf ist eine reine Funktion der Antworten. computePath geht die
 * Schritte in FLOW der Reihe nach durch, ermittelt für jeden Schritt aus den
 * bisherigen Antworten, ob und welche Frage er stellt, und hält bei der
 * ersten unbeantworteten Frage an. Daraus folgt:
 *
 * 1. Wer eine frühe Antwort ändert, bekommt automatisch den neuen Verlauf.
 *    Antworten aus verlassenen Zweigen liegen nicht mehr auf dem Pfad und
 *    fließen nicht ins Matching ein (siehe getActiveAnswers).
 * 2. Jede Frage gehört zu einem Abschnitt. Abschnitte sind die Einheit für
 *    Fortschrittsanzeige, Messung und Rückmeldung im Feed.
 * 3. Was aus dem Anliegen folgt, wird nicht gefragt (Ableiten statt Fragen).
 *    Job verloren setzt etwa die Tätigkeit arbeitssuchend, Kündigung oder
 *    Räumung die Wohnform Miete. Solche Annahmen stehen in computePath unter
 *    assumed und erscheinen auf der Ergebnisseite als Annahme.
 *
 * Kernpfad seit dem Umbau nach dem Facettenmodell (30. November 2026):
 * Thema, Anliegen, Alter, Tätigkeit, Haushalt, Geld, dazu nur bei Bedarf
 * Staatsangehörigkeit, Wohnform, Leistungen und Gesundheit. Bei akuter Not
 * (Notfall oder heute kein Schlafplatz) endet der Fragebogen nach dem Alter.
 * Geprüft mit npm run check:flow.
 */

export type SectionId = "anliegen" | "person" | "zuhause" | "geld" | "gesundheit";

/** Abschnitte in Reihenfolge. Die id erscheint in der Messung als /questionnaire/<id>. */
export const SECTIONS: { id: SectionId; label: string }[] = [
  { id: "anliegen", label: "Dein Anliegen" },
  { id: "person", label: "Über dich" },
  { id: "zuhause", label: "Zuhause" },
  { id: "geld", label: "Geld" },
  { id: "gesundheit", label: "Gesundheit" },
];

export interface PathStep {
  questionId: string;
  section: SectionId;
}

/** Antwort, die aus dem Anliegen folgt und deshalb nicht gefragt wird */
export interface AssumedAnswer {
  questionId: string;
  value: string | string[];
}

interface FlowStep {
  /** Frage dieses Schritts */
  questionId: string;
  section: SectionId;
  /** Bedingung, unter der die Frage gestellt wird. Ohne Angabe immer. */
  when?: (a: UserAnswers) => boolean;
}

const isU18 = (a: UserAnswers) => ageOf(a) === "U18";
const notAkut = (a: UserAnswers) => !isAkut(a);
/** Knappes oder fehlendes Geld */
export const isTight = (a: UserAnswers) =>
  picked(a, "einkommen", "Finanzen_regelmäßig-knapp") || picked(a, "einkommen", "Finanzen_Prekär");

/** Der Fragebogen in Reihenfolge. */
export const FLOW: FlowStep[] = [
  // Dein Anliegen
  { questionId: "thema", section: "anliegen" },
  { questionId: "anliegen", section: "anliegen" },
  // Staatsangehörigkeit nur beim Thema Ankommen in Deutschland (oder wenn ein Anliegen sie ausdrücklich braucht)
  { questionId: "staatsangehoerigkeit", section: "anliegen", when: (a) => !!anliegenOf(a) && (themaOf(a) === "Thema_Ankommen" || anliegenOf(a)?.askNationality === true) },
  // Über dich. Bei akuter Not nur das Alter, weil es über die passenden Notangebote entscheidet
  { questionId: "alter", section: "person" },
  { questionId: "taetigkeit", section: "person", when: notAkut },
  // Zuhause. Jugendliche werden gefragt, wo sie wohnen, statt nach dem Haushalt
  { questionId: "haushalt", section: "zuhause", when: (a) => notAkut(a) && !isU18(a) },
  { questionId: "wohnen_u18", section: "zuhause", when: (a) => notAkut(a) && isU18(a) },
  { questionId: "wohnen_ohne", section: "zuhause", when: (a) => notAkut(a) && isU18(a) && picked(a, "wohnen_u18", "Prekär") },
  // Geld, nicht für Jugendliche. Die Wohnform nur bei knappem Geld (Prüfung auf Wohngeld),
  // Leistungen nur bei knappem Geld oder beim Thema Geld
  { questionId: "einkommen", section: "geld", when: (a) => notAkut(a) && !isU18(a) },
  { questionId: "wohnen", section: "geld", when: (a) => notAkut(a) && !isU18(a) && isTight(a) },
  { questionId: "wohnen_ohne", section: "geld", when: (a) => notAkut(a) && !isU18(a) && picked(a, "wohnen", "Prekär") },
  { questionId: "leistungen", section: "geld", when: (a) => notAkut(a) && !isU18(a) && (isTight(a) || themaOf(a) === "Thema_Geld") },
  // Gesundheit, entfällt bei seelischer Belastung und Sucht (schon im Anliegen enthalten)
  { questionId: "gesundheit", section: "gesundheit", when: (a) => notAkut(a) && !anliegenOf(a)?.skipHealth },
  { questionId: "gesundheit_art", section: "gesundheit", when: (a) => notAkut(a) && picked(a, "gesundheit", "Gesundheit_Ja") },
];

/** Antworten, die aus dem gewählten Anliegen folgen. */
export function impliedAnswers(a: UserAnswers): UserAnswers {
  const implies = anliegenOf(a)?.implies;
  if (!implies) return {};
  const out: UserAnswers = {};
  Object.entries(implies).forEach(([q, v]) => { if (v !== undefined) out[q] = v; });
  return out;
}

/** Antworten mit den Annahmen aus dem Anliegen. Annahmen gelten vor gespeicherten Antworten, weil ihre Frage nicht gestellt wird. */
export const effectiveAnswers = (a: UserAnswers): UserAnswers => ({ ...a, ...impliedAnswers(a) });

/** Einzelauswahl als String, bei Mehrfachauswahl die erste Antwort. */
export const firstAnswer = (a: UserAnswers, questionId: string): string | undefined => {
  const v = a[questionId];
  return Array.isArray(v) ? v[0] : v || undefined;
};

/**
 * Gilt eine Frage als beantwortet? Freiwillige Fragen auch dann, wenn sie
 * übersprungen wurden (leere Auswahl gespeichert).
 */
export const isAnswered = (questionId: string, v: string | string[] | undefined): boolean => {
  if (getQuestionData(questionId)?.optional && v !== undefined) return true;
  return Array.isArray(v) ? v.length > 0 : typeof v === "string" && v.length > 0;
};

const ANSWERED_PLACEHOLDER = "__beantwortet__";

export interface ComputedPath {
  /** Sichtbare Fragen bis einschließlich der ersten unbeantworteten */
  steps: PathStep[];
  /** Erste unbeantwortete Frage oder null, wenn alles beantwortet ist */
  current: PathStep | null;
  complete: boolean;
  /** Antworten, die aus dem Anliegen folgen und nicht gefragt werden */
  assumed: AssumedAnswer[];
}

/** Ermittelt den Fragenverlauf für die gegebenen Antworten. */
export function computePath(answers: UserAnswers): ComputedPath {
  const implied = impliedAnswers(answers);
  const eff = { ...answers, ...implied };
  const assumed: AssumedAnswer[] = Object.entries(implied).map(([questionId, value]) => ({ questionId, value }));
  const steps: PathStep[] = [];
  for (const s of FLOW) {
    if (implied[s.questionId] !== undefined) continue;
    if (s.when && !s.when(eff)) continue;
    // Eine Frage ohne sichtbare Option wird übersprungen
    if (getVisibleOptions(s.questionId, eff).length === 0) continue;
    const step = { questionId: s.questionId, section: s.section };
    steps.push(step);
    if (!isAnswered(s.questionId, answers[s.questionId])) return { steps, current: step, complete: false, assumed };
  }
  return { steps, current: null, complete: true, assumed };
}

/**
 * Nächster Schritt nach currentId, oder null, wenn der Fragebogen damit
 * abgeschlossen ist. answerValue ist die gerade gewählte, evtl. noch nicht
 * gespeicherte Antwort.
 */
export function nextStep(currentId: string, answers: UserAnswers, answerValue?: string | string[]): PathStep | null {
  const current = answerValue ?? answers[currentId];
  const withCurrent = { ...answers, [currentId]: isAnswered(currentId, current) ? current! : ANSWERED_PLACEHOLDER };
  const steps = computePath(withCurrent).steps;
  const i = steps.findIndex((s) => s.questionId === currentId);
  return i >= 0 && i + 1 < steps.length ? steps[i + 1] : null;
}

/** Nächste Frage nach currentId oder "END". */
export function nextQuestionId(currentId: string, answers: UserAnswers, answerValue?: string | string[]): string {
  return nextStep(currentId, answers, answerValue)?.questionId ?? "END";
}

/**
 * Bereinigt Antworten nach einer Änderung. Wer etwa das Thema wechselt, hat
 * ein Anliegen gespeichert, das es im neuen Thema nicht gibt. Solche
 * Antworten fallen weg, bei Mehrfachauswahl nur die unpassenden Teile.
 * Fällt eine Antwort ganz weg, endet der Pfad dort und die Frage wird erneut
 * gestellt.
 */
export function sanitizeAnswers(answers: UserAnswers): UserAnswers {
  const a: UserAnswers = { ...answers };
  for (let guard = 0; guard < 40; guard++) {
    let changed = false;
    const eff = effectiveAnswers(a);
    for (const s of computePath(a).steps) {
      const v = a[s.questionId];
      if (v === undefined) continue;
      const visible = new Set(getVisibleOptions(s.questionId, eff).map((o) => o.id));
      const list = Array.isArray(v) ? v : [v];
      const kept = list.filter((x) => visible.has(x));
      if (kept.length === list.length) continue;
      changed = true;
      if (Array.isArray(v) && kept.length > 0) a[s.questionId] = kept;
      else delete a[s.questionId];
      break; // der Pfad kann sich dadurch ändern, neu berechnen
    }
    if (!changed) return a;
  }
  return a;
}

/**
 * Abschnitt, der nach dem aktuellen voraussichtlich folgt, für den Hinweis
 * „Als Nächstes“ im Feed. Noch offene Antworten werden dafür als beantwortet
 * angenommen, ohne bestimmte Auswahl.
 */
export function nextSectionAfter(currentId: string, answers: UserAnswers): SectionId | null {
  const start = computePath(answers).steps.find((s) => s.questionId === currentId)?.section;
  let probe: UserAnswers = { ...answers };
  let id = currentId;
  for (let guard = 0; guard < 30; guard++) {
    const n = nextStep(id, probe);
    if (!n) return null;
    if (n.section !== start) return n.section;
    probe = { ...probe, [id]: probe[id] ?? ANSWERED_PLACEHOLDER };
    id = n.questionId;
  }
  return null;
}

/** Sind Thema, Anliegen und Alter bekannt? Ab dann lohnt der Blick auf die Ergebnisse. */
export const resultsReachable = (a: UserAnswers): boolean => !!anliegenOf(a) && ageOf(a) !== null;

/** Erste Frage des Fragebogens. */
export const FIRST_QUESTION_ID = FLOW[0].questionId;
