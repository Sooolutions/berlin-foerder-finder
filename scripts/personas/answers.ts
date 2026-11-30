/**
 * Übersetzt eine Testperson in die Antworten des aktuellen Fragebogens.
 *
 * Geht den Verlauf mit computePath durch und wählt je Frage die Antwort,
 * die diese Person geben würde, aus den dort sichtbaren Optionen. Was die
 * Person angibt, aber nicht als Option erscheint, entfällt. Mehrfachauswahl
 * ohne passende Option wird mit der ausschließenden Antwort („Nein, nichts
 * davon“) beantwortet, wie es eine Person im Fragebogen tun müsste.
 *
 * Seit dem Umbau nach dem Facettenmodell (30. November 2026) beginnt der
 * Fragebogen mit Thema und Anliegen. Jede Person nennt dafür ihr wichtigstes
 * Anliegen (Feld anliegen), das Thema folgt daraus. Antworten, die aus dem
 * Anliegen folgen, fragt der Fragebogen nicht. Sie entstehen erst in
 * getActiveAnswers, das die Messung deshalb vor dem Ranking aufruft.
 */
import type { UserAnswers } from "../../src/context/QuestionnaireContext";
import { getVisibleOptions, questionsMap } from "../../src/data/questionnaireData";
import { ANLIEGEN_BY_ID } from "../../src/questionnaire/anliegen";
import { computePath, effectiveAnswers } from "../../src/questionnaire/flow";
import type { PersonaProfil } from "./personas";

const LEISTUNG_IDS: Record<string, string> = {
  Bürgergeld: "Leistung_Bürgergeld", Arbeitslosengeld: "Leistung_ALG1", Wohngeld: "Leistung_Wohngeld",
  BAföG: "Leistung_BAföG", BAB: "Leistung_BAföG", Kinderzuschlag: "Leistung_Kinderzuschlag",
  Rente: "Leistung_Rente", Grundsicherung: "Leistung_Grundsicherung", AsylbLG: "Leistung_AsylbLG",
  Unterhaltsvorschuss: "Leistung_Unterhaltsvorschuss", Elterngeld: "Leistung_Elterngeld",
};

/** Die frühere Finanzfrage kannte mehr Abstufungen als „Reicht das Geld zum Leben?“ */
const EINKOMMEN: Record<string, string> = {
  "Finanzen_regelmäßig-gut": "Finanzen_regelmäßig-gut",
  "Finanzen_regelmäßig-knapp": "Finanzen_regelmäßig-knapp",
  "Finanzen_Ersparnisse": "Finanzen_regelmäßig-knapp",
  "Finanzen_Prekär": "Finanzen_Prekär",
  "Finanzen_Behörde": "KeineAngabe",
};

function wanted(questionId: string, p: PersonaProfil): string[] {
  switch (questionId) {
    case "thema": {
      const def = ANLIEGEN_BY_ID[p.anliegen];
      if (!def) throw new Error(`Unbekanntes Anliegen ${p.anliegen}`);
      return [def.themen[0]];
    }
    case "anliegen": return [p.anliegen];
    case "staatsangehoerigkeit": return [p.staatsangehoerigkeit];
    case "alter": return [p.alter];
    case "taetigkeit": return p.taetigkeiten;
    case "haushalt": {
      const h = p.haushalt.map((x) => `Haushalt_${x}`);
      if (h.length === 0) return [p.wohnen === "WG" || p.wohnen === "Wohnen_Familie" ? "Haushalt_Erwachsene" : "Haushalt_Allein"];
      return h;
    }
    case "wohnen": case "wohnen_u18": return [p.wohnen];
    case "wohnen_ohne": return [p.ohne ?? "Ohne_Nichts"];
    case "einkommen": return [EINKOMMEN[p.einkommen] ?? "KeineAngabe"];
    case "leistungen": {
      const l = p.leistungen.map((x) => LEISTUNG_IDS[x]).filter(Boolean);
      return l.length ? l : ["Leistung_Keine"];
    }
    case "gesundheit": return [p.gesundheit.length ? "Gesundheit_Ja" : "Beeinträchtigung_Nein"];
    case "gesundheit_art": return p.gesundheit.length ? p.gesundheit : ["KeineAngabe"];
    default: throw new Error(`Keine Zuordnung für Frage ${questionId}`);
  }
}

export function personaAnswers(p: PersonaProfil): UserAnswers {
  const a: UserAnswers = {};
  for (let guard = 0; guard < 30; guard++) {
    const { current } = computePath(a);
    if (!current) return a;
    const q = questionsMap[current.questionId];
    const visible = getVisibleOptions(q.id, effectiveAnswers(a));
    const ids = visible.map((o) => o.id);
    const want = wanted(q.id, p).filter((x) => ids.includes(x));
    if (!q.multiSelect) {
      // Einzelauswahl: passende Option, sonst die erste
      a[q.id] = want[0] ?? ids[0];
      continue;
    }
    const chosen = want.slice(0, q.maxSelections ?? 3);
    if (chosen.length) { a[q.id] = chosen; continue; }
    if (q.optional) { a[q.id] = []; continue; }
    const fallback = visible.find((o) => o.exclusive && !o.subtle) ?? visible[0];
    a[q.id] = [fallback.id];
  }
  throw new Error("Fragebogen endet nicht");
}
