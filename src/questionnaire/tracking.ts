import type { SectionId } from "@/questionnaire/flow";

/**
 * Abschnittsmessung für die Abschlussquote.
 *
 * Erreicht jemand einen neuen Abschnitt des Fragebogens, wird ein virtueller
 * Seitenaufruf /questionnaire/<abschnitt> an Vercel Web Analytics gemeldet.
 * Im Dashboard ergibt sich daraus der Trichter (seit dem Umbau nach dem
 * Facettenmodell, 30. November 2026)
 *   /questionnaire (geöffnet) → /questionnaire/start (Einführung bestätigt)
 *   → /questionnaire/anliegen (Thema gewählt) → /questionnaire/person
 *   → /questionnaire/zuhause → /questionnaire/geld → /questionnaire/gesundheit
 *   → /results.
 * Abschnitte, die für jemanden entfallen (etwa Geld für Jugendliche oder alles
 * nach dem Alter bei akuter Not), fehlen in dessen Durchlauf. Wer einen
 * unterbrochenen Durchlauf fortsetzt, meldet zusätzlich einmal
 * /questionnaire/fortsetzen, wer vorzeitig zu den Ergebnissen springt,
 * /questionnaire/frueh.
 *
 * Übermittelt wird nur der Name des Abschnitts, nie eine Antwort. Es werden
 * keine Cookies gesetzt, die Verarbeitung ist durch den bestehenden Abschnitt
 * zu Vercel Analytics in der Datenschutzerklärung abgedeckt. Jeder Abschnitt
 * zählt höchstens einmal pro Durchlauf, damit Vor- und Zurückblättern die
 * Zahlen nicht aufbläht. Die schon gemeldeten Abschnittsnamen liegen dafür wie
 * die Antworten im sessionStorage, damit auch Neuladen nicht doppelt zählt.
 *
 * window.va ist die Warteschlange, die <Analytics /> anlegt (siehe
 * @vercel/analytics, Funktion pageview). Eigene Ereignisse (track) sind im
 * Hobby-Tarif nicht verfügbar, Seitenaufrufe schon.
 */
export type TrackedSection = SectionId | "start" | "fortsetzen" | "frueh";

const TRACKED_KEY = "questionnaireTracked_v4";

const readReported = (): TrackedSection[] => {
  try {
    if (typeof sessionStorage === "undefined") return [];
    const parsed: unknown = JSON.parse(sessionStorage.getItem(TRACKED_KEY) ?? "[]");
    return Array.isArray(parsed) ? (parsed.filter((x) => typeof x === "string") as TrackedSection[]) : [];
  } catch {
    return [];
  }
};

const reported = new Set<TrackedSection>(readReported());

const persistReported = () => {
  try {
    sessionStorage.setItem(TRACKED_KEY, JSON.stringify([...reported]));
  } catch {
    // ohne Speicher zählt die Sperre nur bis zum Neuladen
  }
};

export function trackSection(section: TrackedSection | null | undefined): void {
  if (!section || reported.has(section) || typeof window === "undefined") return;
  reported.add(section);
  persistReported();
  try {
    window.va?.("pageview", { route: "/questionnaire/[abschnitt]", path: `/questionnaire/${section}` });
  } catch {
    // Messung darf den Fragebogen nie stören
  }
}

/** Neuer Durchlauf: Abschnitte dürfen wieder gezählt werden. */
export function resetSectionTracking(): void {
  reported.clear();
  try {
    sessionStorage.removeItem(TRACKED_KEY);
  } catch {
    // nichts zu tun
  }
}
