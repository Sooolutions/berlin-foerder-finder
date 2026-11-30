import type { UserAnswers } from "@/context/QuestionnaireContext";
import { ageOf, chosenActivities, hasChildren, hasImpairment, picked } from "@/data/questionnaireData";
import { anliegenOf, bedarfeOf, bedarfTag } from "@/questionnaire/anliegen";
import { benefitProfile, type BenefitProfile } from "@/questionnaire/benefits";

/**
 * Ableitungen aus Antworten und Antwortkombinationen.
 *
 * Manche Angaben macht der Fragebogen nicht direkt, weil sie aus anderen
 * Antworten folgen, etwa finanzielle Belastung aus knappem Geld. Andere
 * ergeben sich erst aus der Kombination, etwa „alleinerziehend“ aus Kindern
 * im Haushalt ohne Partnerin oder Partner, oder Bedarf an Studienfinanzierung
 * aus Studium und knappem Geld. Seit dem Umbau nach dem Facettenmodell
 * kommen die Bedarfe des Anliegens (Pseudo-Tags Bedarf_<wert>) und die
 * Brückentabelle aus src/questionnaire/anliegen.ts hinzu. Die Ableitungen
 * fließen als zusätzliche Tags ins Matching ein, mit einem Gewichtsfaktor und
 * mit den Antworten, aus denen sie stammen, damit die Ergebnisseite sie dort
 * einordnen kann.
 *
 * Grundsätze
 * 1. Abgeleitetes zählt weniger als selbst Angeklicktes (Faktor unter 1),
 *    außer es ersetzt eine Frage, die nicht mehr gestellt wird.
 * 2. Abgeleitetes schließt nie hart aus. Herabstufungen bei Leistungen
 *    regelt benefits.ts.
 */

export interface DerivedTag {
  tag: string;
  /** Faktor auf das Grundgewicht des Tags, 1 wie selbst angeklickt */
  factor: number;
  /** Antworten, aus denen die Ableitung folgt (Frage-id und Options-id) */
  sources: { questionId: string; optionId: string }[];
}

export interface DerivedProfile {
  derived: DerivedTag[];
  /** Verstärkung angeklickter oder abgeleiteter Tags, etwa bei akuter Wohnungsnot */
  boosts: Map<string, number>;
  /** Akute Wohnungslosigkeit: draußen, im Fahrzeug, in der Notunterkunft oder heute ohne Schlafplatz */
  acute: boolean;
  /** Vorrang für Angebote mit dem Bedarf des Anliegens, akut 40 und dringend 15 Punkte */
  priority?: { bedarf: string; bonus: number; akut: boolean };
  benefits: BenefitProfile;
}

/** Leistungen, die als Sozialleistung im bisherigen Sinn gelten (ohne Rente, Elterngeld, Unterhaltsvorschuss). */
const SOCIAL_BENEFITS = [
  "Leistung_Bürgergeld", "Leistung_ALG1", "Leistung_Wohngeld", "Leistung_Kinderzuschlag",
  "Leistung_BAföG", "Leistung_Grundsicherung", "Leistung_AsylbLG",
];
const TIGHT = ["Finanzen_regelmäßig-knapp", "Finanzen_Prekär"];
const ACUTE = ["Ohne_Öffentlich", "Ohne_Fahrzeug", "Ohne_Not"];

/** Punkte für Angebote mit dem Bedarf eines akuten oder dringenden Anliegens */
export const PRIORITY_AKUT = 40;
export const PRIORITY_DRINGEND = 15;

const selected = (a: UserAnswers, questionId: string): string[] => {
  const v = a[questionId];
  return Array.isArray(v) ? v : v ? [v] : [];
};

export function deriveProfile(a: UserAnswers): DerivedProfile {
  const out: DerivedTag[] = [];
  const add = (tag: string, factor: number, sources: DerivedTag["sources"]) => {
    if (sources.length === 0) return;
    const existing = out.find((d) => d.tag === tag);
    if (existing) {
      existing.sources.push(...sources);
      existing.factor = Math.max(existing.factor, factor);
    } else out.push({ tag, factor, sources });
  };
  const src = (questionId: string, ids: string[]) =>
    selected(a, questionId).filter((id) => ids.includes(id)).map((optionId) => ({ questionId, optionId }));
  const acts = chosenActivities(a);
  const act = (id: string) => (acts.includes(id) ? [{ questionId: "taetigkeit", optionId: id }] : []);
  const lowIncome = src("einkommen", TIGHT);
  /** Kombination: nur wenn beide Seiten vorliegen */
  const both = (x: DerivedTag["sources"], y: DerivedTag["sources"]) => (x.length && y.length ? [...x, ...y] : []);

  // Anliegen: Bedarfe als Pseudo-Tags und Brücke zu den bisherigen Tags
  const def = anliegenOf(a);
  if (def) {
    const s = [{ questionId: "anliegen", optionId: def.id }];
    bedarfeOf(def).forEach(({ bedarf, factor }) => add(bedarfTag(bedarf), factor, s));
    (def.tags ?? []).forEach(([tag, factor]) => add(tag, factor, s));
    acts.forEach((x) => (def.byActivity?.[x] ?? []).forEach(([tag, factor]) => add(tag, factor, s)));
  }

  // Ersatz für Fragen, die nicht mehr gestellt werden
  // 1. Bezug einer Sozialleistung
  add("Finanzen_Sozialleistung", 1, src("leistungen", SOCIAL_BENEFITS));
  // 2. Knappes oder fehlendes Geld bedeutet finanzielle Belastung
  add("Herausforderung_Finanzen", 0.75, lowIncome);
  // 3. Wer Angehörige pflegt, kümmert sich um Angehörige
  add("Herausforderung_Pflege", 1, act("Pflege"));
  // 4. Eine Beeinträchtigung ist eine gesundheitliche Herausforderung
  if (hasImpairment(a)) add("Herausforderung_Gesundheit", ageOf(a) === "65plus" ? 1 : 0.5, src("gesundheit_art", selected(a, "gesundheit_art")));
  // 5. Kinder im Haushalt ohne Partnerin oder Partner
  if (hasChildren(a) && !picked(a, "haushalt", "Haushalt_Partner")) {
    add("Haushalt_Alleinerziehend", 1, src("haushalt", ["Haushalt_Kinder_U6", "Haushalt_Kinder_6_17"]));
  }

  // Kombinationen mit halbem Gewicht
  // 6. bis 8. Ausbildung, Studium oder Familie bei knappem Geld: Finanzierungshilfen dafür
  add("Studium_Finanzen", 0.5, both(act("Studium"), lowIncome));
  add("Ausbildung_Finanzen", 0.5, both(act("Ausbildung"), lowIncome));
  const family = [...act("Familie"), ...src("haushalt", ["Haushalt_Kinder_U6", "Haushalt_Kinder_6_17", "Haushalt_Schwanger"])];
  add("Familie_Finanzierung", 0.5, both(family, lowIncome));
  // 9. Rente, Erwerbsminderung oder Arbeitssuche bei knappem Geld
  add("Rente_Finanzen", 0.5, both(act("Rente"), lowIncome));
  add("Erwerbsunfähig_Finanzen", 0.5, both(act("Erwerbsunfähig"), lowIncome));
  add("Arbeitssuche_Finanzen", 0.5, both(act("Arbeitssuchend"), lowIncome));
  // 10. Pflege neben Beruf: Vereinbarkeit
  const caring = [...act("Pflege"), ...(def?.id === "Anliegen_Pflege" ? [{ questionId: "anliegen", optionId: def.id }] : [])];
  add("Pflege_Vereinbarkeit", 0.5, both(caring, [...act("Arbeiten"), ...act("Selbstständig")]));
  // 11. Psychische Einschränkung bei Arbeitssuche: psychologische Begleitung
  add("Arbeitssuche_Psychisch", 0.5, both(act("Arbeitssuchend"), src("gesundheit_art", ["Beeinträchtigung_Psychisch"])));

  // Selbst angeklickte Tags nicht doppelt zählen
  const direct = new Set(Object.values(a).flatMap((v) => (Array.isArray(v) ? v : [v])));
  const derived = out.filter((d) => !direct.has(d.tag));

  // 12. Akute Wohnungslosigkeit: Notangebote haben Vorrang vor allem anderen
  //     (stärkeres Gewicht hier, fester Vorrang in rankFundings über ACUTE_BONUS)
  const fromQuestion = selected(a, "wohnen_ohne").filter((x) => ACUTE.includes(x));
  const fromAnliegen = def?.akut && def.bedarf === "notversorgung" ? (def.tags ?? []).map(([t]) => t).filter((t) => ACUTE.includes(t)) : [];
  const acute = fromQuestion.length > 0 || fromAnliegen.length > 0;
  const boosts = new Map<string, number>();
  if (acute) {
    boosts.set("Prekär", 3);
    [...fromQuestion, ...fromAnliegen].forEach((x) => boosts.set(x, 3));
  }

  // 13. Vorrang für den Bedarf eines akuten oder dringenden Anliegens
  const priority = def?.bedarf && (def.akut || def.dringend)
    ? { bedarf: def.bedarf, bonus: def.akut ? PRIORITY_AKUT : PRIORITY_DRINGEND, akut: def.akut === true }
    : undefined;

  return { derived, boosts, acute, priority, benefits: benefitProfile(a) };
}

/** Nur die abgeleiteten Tags (Kurzform). */
export function deriveTags(a: UserAnswers): DerivedTag[] {
  return deriveProfile(a).derived;
}
