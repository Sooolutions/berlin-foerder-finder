/**
 * Prüft den Fragebogen auf strukturelle Fehler.
 *   npm run check:questionnaire
 *
 * 1. Jede Frage hat Optionen, jede Options-id ist innerhalb ihrer Frage eindeutig.
 * 2. Jede Options-id ist ein gültiger Tag (tagConstants.ts), eine Altersgruppe oder
 *    eine Antwort ohne Tag (Thema, Anliegen, Ja bei Gesundheit).
 * 3. Jede Frage in FLOW existiert, jede Frage kommt in FLOW vor.
 * 4. Mehrfachauswahl hat ein sinnvolles Maximum, Einzelauswahl keine exklusiven Optionen.
 * 5. Jede Option ist für mindestens eine Altersgruppe sichtbar.
 */
import { AGE_GROUPS, getAllQuestions, QUESTIONNAIRE_ONLY_IDS, questionsMap } from "../src/data/questionnaireData";
import { ANLIEGEN_DEFS, BEDARF_IDS, THEMA_DEFS } from "../src/questionnaire/anliegen";
import { FLOW } from "../src/questionnaire/flow";
import { ALL_VALID_TAGS } from "../src/utils/tagConstants";

const errors: string[] = [];
const flowIds = new Set(FLOW.map((s) => s.questionId));

for (const q of getAllQuestions()) {
  if (q.options.length === 0) errors.push(`${q.id}: keine Optionen`);
  const ids = q.options.map((o) => o.id);
  if (new Set(ids).size !== ids.length) errors.push(`${q.id}: doppelte Options-id`);
  for (const o of q.options) {
    if (!ALL_VALID_TAGS.has(o.id) && !QUESTIONNAIRE_ONLY_IDS.has(o.id)) errors.push(`${q.id}: ${o.id} ist kein gültiger Tag`);
    if (!o.label.trim()) errors.push(`${q.id}: ${o.id} ohne Text`);
    if (o.ages && o.ages.length === 0) errors.push(`${q.id}: ${o.id} für keine Altersgruppe sichtbar`);
    if (o.exclusive && !q.multiSelect) errors.push(`${q.id}: exklusive Option ${o.id} in Einzelauswahl`);
    for (const age of Object.keys(o.labelByAge ?? {})) {
      if (o.ages && !o.ages.includes(age as (typeof AGE_GROUPS)[number])) errors.push(`${q.id}: ${o.id} hat Text für ${age}, ist dort aber nicht sichtbar`);
    }
  }
  if (q.multiSelect && (!q.maxSelections || q.maxSelections < 1)) errors.push(`${q.id}: Mehrfachauswahl ohne Maximum`);
  if (!flowIds.has(q.id)) errors.push(`${q.id} kommt im Verlauf (FLOW) nicht vor`);
}
for (const id of flowIds) if (!questionsMap[id]) errors.push(`FLOW enthält unbekannte Frage ${id}`);

// Themen und Anliegen: jedes Thema hat Anliegen, jedes Anliegen gültige Bedarfe und Brücken-Tags
const bedarfe = new Set<string>(BEDARF_IDS);
for (const t of THEMA_DEFS) {
  const n = ANLIEGEN_DEFS.filter((d) => d.themen.includes(t.id)).length;
  if (n === 0) errors.push(`Thema ${t.id} ohne Anliegen`);
  if (n > 8) errors.push(`Thema ${t.id} hat ${n} Anliegen, höchstens sieben sichtbare plus „Etwas anderes“`);
  t.bedarfe.forEach((b) => { if (!bedarfe.has(b)) errors.push(`Thema ${t.id}: unbekannter Bedarf ${b}`); });
}
for (const d of ANLIEGEN_DEFS) {
  if (d.label.split(/\s+/).length > 5) errors.push(`Anliegen ${d.id}: Text länger als fünf Wörter`);
  [d.bedarf, ...(d.neben ?? [])].filter(Boolean).forEach((b) => { if (!bedarfe.has(b!)) errors.push(`Anliegen ${d.id}: unbekannter Bedarf ${b}`); });
  if (!d.bedarf && !(d.neben ?? []).length) errors.push(`Anliegen ${d.id} ohne Bedarf`);
  const bridges = [...(d.tags ?? []), ...Object.values(d.byActivity ?? {}).flat()];
  bridges.forEach(([t, f]) => {
    if (!ALL_VALID_TAGS.has(t)) errors.push(`Anliegen ${d.id}: Brücken-Tag ${t} ist kein gültiger Tag`);
    if (!(f > 0 && f <= 1)) errors.push(`Anliegen ${d.id}: Faktor ${f} für ${t} außerhalb von 0 bis 1`);
  });
  Object.entries(d.implies ?? {}).forEach(([q, v]) => {
    const list = Array.isArray(v) ? v : [v];
    list.forEach((x) => { if (!questionsMap[q]?.options.some((o) => o.id === x)) errors.push(`Anliegen ${d.id}: Annahme ${q}=${x} ist keine Option`); });
  });
}
// Fragen höchstens sieben Wörter
for (const q of getAllQuestions()) {
  for (const text of [q.question, ...(q.questionVariants ?? [])]) {
    if (text.split(/\s+/).length > 7) errors.push(`${q.id}: Frage „${text}“ hat mehr als sieben Wörter`);
  }
}

if (errors.length) { console.error(errors.join("\n")); process.exit(1); }
console.log(`OK: ${getAllQuestions().length} Fragen, ${THEMA_DEFS.length} Themen, ${ANLIEGEN_DEFS.length} Anliegen, alle Options-ids und Brücken-Tags gültig, alle Fragen im Verlauf.`);
