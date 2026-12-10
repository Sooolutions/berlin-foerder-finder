/**
 * Unterlagen je Angebot (Spalte funding.unterlagen, seit Dezember 2026).
 *
 * Das Feld beantwortet die Frage „Was brauche ich dafür?“ und steht deshalb
 * neben dem Antragsprozess, der beschreibt, wie und wo man etwas beantragt.
 * Formulare und Online-Anträge tragen einen direkten Link, Nachweise
 * erscheinen als Checkliste, in der Druckansicht mit Kästchen zum Abhaken.
 *
 * Aufbau in der Datenbank (geprüft durch work.unterlagen_fehler):
 *   { "noetig": true, "liste": [{ "art": "online", "name": "…", "url": "https://…" },
 *                               { "art": "nachweis", "name": "Mietvertrag", "hinweis": "…" }],
 *     "hinweis": "…", "quelle": "https://…", "stand": "2026-12-07" }
 * null bedeutet noch nicht erfasst, dann zeigt die Karte nichts an.
 * noetig = false bedeutet, dass keine Unterlagen nötig sind. Die Liste darf
 * dann Dinge enthalten, die zum Termin hilfreich sind.
 */

export type UnterlageArt = 'formular' | 'online' | 'nachweis';

export interface Unterlage {
  art: UnterlageArt;
  /** Deutscher Name. Gängige Nachweise tragen die Bezeichnung aus STANDARD_UNTERLAGEN und werden übersetzt. */
  name: string;
  /** Pflicht bei formular und online: direkter Link zum Formular bzw. Online-Antrag */
  url?: string;
  /** Bedingung oder Zeitraum, z. B. „der letzten drei Monate“ */
  hinweis?: string;
}

export interface Unterlagen {
  noetig: boolean;
  liste: Unterlage[];
  hinweis?: string;
  /** Seite, auf der die Unterlagen stehen */
  quelle: string;
  /** Datum der letzten Prüfung, JJJJ-MM-TT */
  stand: string;
}

/**
 * Standardnachweise, gleichlautend mit public.vokabular (facette unterlage).
 * Der deutsche Text ist zugleich der Übersetzungsschlüssel (src/i18n/*.ts).
 * Neue Einträge hier und im Vokabular anlegen und in allen Sprachen übersetzen.
 */
export const STANDARD_UNTERLAGEN = [
  'Personalausweis oder Reisepass',
  'Aufenthaltstitel',
  'Aufenthaltsgestattung oder Duldung',
  'Meldebescheinigung',
  'Geburtsurkunde des Kindes',
  'Aktuelles Passfoto',
  'Steuer-Identifikationsnummer',
  'Sozialversicherungsnummer',
  'Gesundheitskarte der Krankenkasse',
  'Bankverbindung (IBAN)',
  'Nachweis über Kranken- und Pflegeversicherung',
  'Vollmacht',
  'Einkommensnachweise',
  'Lohn- oder Gehaltsabrechnungen',
  'Kontoauszüge',
  'Nachweise über Vermögen',
  'Aktueller Leistungsbescheid',
  'Rentenbescheid',
  'Arbeitsvertrag',
  'Arbeitsbescheinigung des Arbeitgebers',
  'Einkommensteuerbescheid',
  'Nachweise über Unterhalt',
  'Nachweise über Schulden',
  'Mietvertrag',
  'Mietbescheinigung',
  'Neben- und Heizkostenabrechnung',
  'Wohnungsgeberbestätigung',
  'Kündigung oder Räumungsklage',
  'Mutterpass',
  'Nachweis über das Sorgerecht',
  'Nachweis der Vaterschaft',
  'Berliner Familienpass',
  'Schülerausweis',
  'Schulbescheinigung',
  'Studierendenausweis',
  'Immatrikulationsbescheinigung',
  'Ausbildungsvertrag',
  'Zeugnisse und Abschlüsse',
  'Lebenslauf',
  'Ärztliche Befunde und Atteste',
  'Schwerbehindertenausweis',
  'Bescheid über den Pflegegrad',
  'Ermäßigungsnachweis',
  'Beratungshilfeschein',
  'Briefe und Bescheide, um die es geht',
  'Mahnungen und Schreiben der Gläubiger',
] as const;

const ARTEN: readonly string[] = ['formular', 'online', 'nachweis'];

const isHttps = (v: unknown): v is string => typeof v === 'string' && /^https:\/\/\S+$/.test(v);
const text = (v: unknown): string | undefined => (typeof v === 'string' && v.trim() ? v.trim() : undefined);

/**
 * Liest das Feld defensiv. Unvollständige Einträge fallen weg, ein
 * unbrauchbares Feld ergibt null, die Karte zeigt dann keinen Block.
 */
export function readUnterlagen(value: unknown): Unterlagen | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.noetig !== 'boolean') return null;

  const liste: Unterlage[] = Array.isArray(v.liste)
    ? v.liste.flatMap((raw): Unterlage[] => {
        if (!raw || typeof raw !== 'object') return [];
        const it = raw as Record<string, unknown>;
        const name = text(it.name);
        if (typeof it.art !== 'string' || !ARTEN.includes(it.art) || !name) return [];
        const url = isHttps(it.url) ? it.url : undefined;
        if (it.art !== 'nachweis' && !url) return [];
        return [{ art: it.art as UnterlageArt, name, url, hinweis: text(it.hinweis) }];
      })
    : [];

  if (v.noetig && liste.length === 0) return null;
  return {
    noetig: v.noetig,
    liste,
    hinweis: text(v.hinweis),
    quelle: isHttps(v.quelle) ? v.quelle : '',
    stand: typeof v.stand === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v.stand) ? v.stand : '',
  };
}

/** Formulare und Online-Anträge, in der Reihenfolge der Quelle */
export const formulareOf = (u: Unterlagen) => u.liste.filter((x) => x.art !== 'nachweis');

/** Nachweise zum Beilegen oder Mitbringen, in der Reihenfolge der Quelle */
export const nachweiseOf = (u: Unterlagen) => u.liste.filter((x) => x.art === 'nachweis');

const LOCALES: Record<string, string> = { de: 'de-DE', en: 'en-GB', tr: 'tr-TR', ar: 'ar', uk: 'uk-UA' };

/** Prüfdatum als „Dezember 2026“ in der gewählten Sprache */
export function formatStand(stand: string, lang: string): string {
  if (!stand) return '';
  const [y, m] = stand.split('-').map(Number);
  try {
    return new Date(Date.UTC(y, m - 1, 15)).toLocaleDateString(LOCALES[lang] ?? 'de-DE', {
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC',
    });
  } catch {
    return stand.slice(0, 7);
  }
}

/** Adresse ohne Protokoll und www, für Quellenangaben und Druck */
export const prettyUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/** Nur der Host, z. B. service.berlin.de */
export const hostOf = (url: string) => prettyUrl(url).split('/')[0];
