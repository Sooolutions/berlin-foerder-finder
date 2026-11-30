/**
 * Prüft den Fragenverlauf (src/questionnaire/flow.ts) an allen
 * verlaufsrelevanten Antwortkombinationen.
 *   npm run check:flow
 *
 * Zwei Durchläufe, damit die Zahl der Kombinationen handhabbar bleibt.
 * Durchlauf A probiert jedes Thema, jedes Anliegen, jede Altersgruppe und
 * jede Tätigkeit (einzeln und als ein Paar) bei sonst festen Antworten.
 * Durchlauf B nimmt die Anliegen, die den Verlauf verändern (Annahmen, akute
 * Not, übersprungene Gesundheit, Staatsangehörigkeit), und kombiniert dazu
 * Haushalt, Geld, Wohnform, Leistungen und Gesundheit. Für jeden Pfad muss gelten:
 *   1. Der Pfad endet regulär, mit höchstens zwölf Fragen (ungünstigster Fall:
 *      neu in Deutschland, ohne Wohnung, knappes Geld, gesundheitliche Einschränkung).
 *   2. Jede Frage auf dem Pfad zeigt mindestens eine Option.
 *   3. Auf einer gestellten Frage ist jede gespeicherte Antwort auch sichtbar.
 *   4. nextQuestionId führt Schritt für Schritt genau durch diesen Pfad.
 *   5. getActiveAnswers liefert genau die Antworten des Pfads und die Annahmen.
 *   6. Eine Frage, deren Antwort aus dem Anliegen folgt, wird nicht gestellt.
 *   7. Bei akuter Not endet der Fragebogen nach dem Alter.
 * Für eine Stichprobe vollständiger Pfade wird zusätzlich das Thema und das
 * Alter geändert (wie beim Bearbeiten im Feed). Nach sanitizeAnswers müssen
 * alle Antworten auf dem neuen Pfad sichtbar sein.
 * Außerdem muss jede Frage und jede Option in mindestens einem Pfad vorkommen.
 */
import type { UserAnswers } from "../src/context/QuestionnaireContext";
import { AGE_GROUPS, getAllQuestions, getVisibleOptions, questionsMap } from "../src/data/questionnaireData";
import { ANLIEGEN_BY_ID, isAkut, THEMA_DEFS } from "../src/questionnaire/anliegen";
import { computePath, effectiveAnswers, impliedAnswers, nextQuestionId, nextSectionAfter, sanitizeAnswers, SECTIONS } from "../src/questionnaire/flow";
import { ASSUMED_KEY, getActiveAnswers } from "../src/utils/answerMappingUtils";

const errors: string[] = [];
const seenQuestions = new Set<string>();
const seenOptions = new Set<string>();
const sectionIds = new Set(SECTIONS.map((s) => s.id));
let paths = 0;
let longest = 0;
const lengths: number[] = [];
const samples: UserAnswers[] = [];

/** Anliegen, die den Verlauf verändern, für Durchlauf B */
const PATH_RELEVANT = [
  "Anliegen_GeldReichtNicht", "Anliegen_LeistungBeantragen", "Anliegen_GeldBildung", "Anliegen_Kuendigung",
  "Anliegen_KeinSchlafplatz", "Anliegen_JobVerloren", "Anliegen_Gruendung", "Anliegen_KindKommt",
  "Anliegen_Psyche", "Anliegen_Krankheit", "Anliegen_NeuAngekommen", "Anliegen_Recht", "Anliegen_Notfall_Gewalt",
];

type Pass = "A" | "B";

function variants(questionId: string, a: UserAnswers, pass: Pass): Array<string | string[]> {
  const eff = effectiveAnswers(a);
  const opts = getVisibleOptions(questionId, eff);
  opts.forEach((o) => seenOptions.add(`${questionId}:${o.id}`));
  const ids = opts.map((o) => o.id);
  const q = questionsMap[questionId];
  if (questionId === "thema") return pass === "A" ? ids : ids;
  if (questionId === "anliegen") return pass === "A" ? ids : ids.filter((x) => PATH_RELEVANT.includes(x));
  if (questionId === "alter") return ids;
  if (questionId === "taetigkeit") {
    if (pass === "B") return [[ids[0]]];
    const out: string[][] = ids.map((x) => [x]);
    if (ids.length > 1) out.push([ids[0], ids[ids.length - 1]]);
    return out;
  }
  if (pass === "A") {
    // Durchlauf A: übrige Fragen mit der ersten sichtbaren Antwort
    return [q.multiSelect ? [ids[0]] : ids[0]];
  }
  if (!q.multiSelect) {
    if (questionId === "staatsangehoerigkeit") return ids.slice(0, 2);
    if (questionId === "wohnen_ohne") return [ids[0], ids[ids.length - 1]];
    if (questionId === "gesundheit_art") return [ids[0], "KeineAngabe"];
    return ids;
  }
  switch (questionId) {
    case "haushalt":
      return [["Haushalt_Allein"], ["Haushalt_Partner", "Haushalt_Kinder_U6"], ["Haushalt_Kinder_6_17"], ["Haushalt_Schwanger"]]
        .filter((v) => v.every((x) => ids.includes(x)));
    case "leistungen":
      return [[ids.find((x) => x.startsWith("Leistung_") && x !== "Leistung_Keine")!], ["Leistung_Keine"]].filter((v) => v[0]);
    default:
      return [[ids[0]]];
  }
}

function walk(a: UserAnswers, depth: number, pass: Pass) {
  if (errors.length > 20) return;
  const p = computePath(a);
  const eff = effectiveAnswers(a);
  if (depth > 20 || p.steps.length > 12) { errors.push(`Pfad zu lang (${p.steps.length}): ${JSON.stringify(a)}`); return; }
  const implied = impliedAnswers(a);
  p.steps.forEach((s) => {
    seenQuestions.add(s.questionId);
    if (!sectionIds.has(s.section)) errors.push(`${s.questionId} ohne gültigen Abschnitt`);
    if (implied[s.questionId] !== undefined) errors.push(`${s.questionId} wird gefragt, obwohl die Antwort aus dem Anliegen folgt: ${JSON.stringify(a)}`);
    const visible = new Set(getVisibleOptions(s.questionId, eff).map((o) => o.id));
    if (visible.size === 0) errors.push(`${s.questionId} ohne sichtbare Option bei ${JSON.stringify(a)}`);
    const v = a[s.questionId];
    (Array.isArray(v) ? v : v ? [v] : []).forEach((x) => { if (!visible.has(x)) errors.push(`${s.questionId}: Antwort ${x} nicht sichtbar bei ${JSON.stringify(a)}`); });
  });
  if (p.complete) {
    paths++;
    longest = Math.max(longest, p.steps.length);
    lengths.push(p.steps.length);
    if (paths % 400 === 0) samples.push(a);
    const ids = p.steps.map((s) => s.questionId);
    // Akute Not: nach Thema, Anliegen und Alter ist Schluss
    if (isAkut(a) && ids.join("|") !== "thema|anliegen|alter") errors.push(`Akute Not, aber Pfad ${ids.join(", ")}`);
    // nextQuestionId führt durch denselben Pfad, Antworten der Mehrfachauswahl
    // werden wie in der Kartenoberfläche erst beim Wechsel mitgegeben
    let partial: UserAnswers = {};
    for (let i = 0; i < ids.length; i++) {
      const next = nextQuestionId(ids[i], partial, a[ids[i]]);
      const expected = ids[i + 1] ?? "END";
      if (next !== expected) { errors.push(`nextQuestionId nach ${ids[i]}: ${next} statt ${expected} bei ${JSON.stringify(a)}`); break; }
      partial = { ...partial, [ids[i]]: a[ids[i]] };
    }
    const active = getActiveAnswers({ ...a, verwaist: "x" });
    const expectedKeys = [...ids, ...p.assumed.map((x) => x.questionId), ...(p.assumed.length ? [ASSUMED_KEY] : [])];
    if (Object.keys(active).join("|") !== expectedKeys.join("|")) errors.push(`getActiveAnswers weicht ab bei ${JSON.stringify(a)}`);
    p.assumed.forEach((x) => { if (JSON.stringify(active[x.questionId]) !== JSON.stringify(x.value)) errors.push(`Annahme ${x.questionId} fehlt in getActiveAnswers`); });
    return;
  }
  const q = p.current!.questionId;
  for (const v of variants(q, a, pass)) walk({ ...a, [q]: v }, depth + 1, pass);
}

walk({}, 0, "A");
walk({}, 0, "B");
seenOptions.add("anliegen:any");

for (const q of getAllQuestions()) {
  if (!seenQuestions.has(q.id)) errors.push(`Frage ${q.id} kommt in keinem Pfad vor`);
}

// Nachträglich geändertes Thema oder Alter: abhängige Antworten werden bereinigt
let sanitized = 0;
for (const a of samples) {
  const changes: UserAnswers[] = [
    ...AGE_GROUPS.map((age) => ({ ...a, alter: age })),
    ...THEMA_DEFS.map((t) => ({ ...a, thema: t.id })),
  ];
  for (const changed of changes) {
    const b = sanitizeAnswers(changed);
    sanitized++;
    const eff = effectiveAnswers(b);
    for (const s of computePath(b).steps) {
      const visible = new Set(getVisibleOptions(s.questionId, eff).map((o) => o.id));
      const v = b[s.questionId];
      (Array.isArray(v) ? v : v ? [v] : []).forEach((x) => { if (!visible.has(x)) errors.push(`sanitizeAnswers: ${s.questionId}=${x} bleibt sichtbar ungültig`); });
    }
    const cur = computePath(b).current;
    if (cur) nextSectionAfter(cur.questionId, b);
  }
}

// Jedes Anliegen kommt in Durchlauf A vor, jede Option für irgendeine Lage
for (const id of Object.keys(ANLIEGEN_BY_ID)) if (!seenOptions.has(`anliegen:${id}`)) errors.push(`Anliegen ${id} wird nie angezeigt`);
const unseen = getAllQuestions().flatMap((q) => q.options.filter((o) => !seenOptions.has(`${q.id}:${o.id}`)).map((o) => `${q.id}:${o.id}`));
unseen.forEach((x) => errors.push(`Option ${x} wird nie angezeigt`));

if (errors.length) { console.error(errors.slice(0, 25).join("\n")); process.exit(1); }
const sorted = [...lengths].sort((x, y) => x - y);
const median = sorted[Math.floor(sorted.length / 2)];
console.log(`OK: ${paths} vollständige Pfade geprüft (Median ${median}, längster ${longest} Fragen), alle ${seenQuestions.size} Fragen und ${seenOptions.size - 1} Optionen erreichbar, ${sanitized} Änderungen von Thema oder Alter sauber bereinigt.`);
