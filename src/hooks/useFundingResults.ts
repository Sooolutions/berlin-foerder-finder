
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { fetchAllRows } from "@/integrations/supabase/fetchAll";
import { UserAnswers } from "@/context/QuestionnaireContext";
import { getAgeRange, rankFundings } from "@/utils/answerMappingUtils";

export interface Funding {
  id: string;
  title: string;
  description: string;
  organization: string;
  amount: string | null;
  application_deadline: string | null;
  application_process: string | null;
  url: string;
  contact_email: string | null;
  contact_phone: string | null;
  categories: string[];
  tags: string[];
  min_age: number | null;
  max_age: number | null;
  funding_type?: 'staatlich' | 'privat' | 'karitativ' | null;
  /** Bezirke, für die das Angebot gilt. Leer oder null bedeutet berlinweit. */
  district?: string[] | null;
  benefit_type?: string | null;
  requires_benefits?: string[] | null;
  /** Hauptzweck nach dem Facettenmodell (Wert aus public.vokabular, Facette bedarf) */
  bedarf_primaer?: string | null;
  /** Höchstens zwei Nebenbedarfe */
  bedarf_sekundaer?: string[] | null;
  /**
   * Unterlagen und Formulare (jsonb, siehe src/data/unterlagen.ts). null heißt
   * noch nicht erfasst. Immer über readUnterlagen() lesen.
   */
  unterlagen?: unknown;
  /** Begründung aus den Leistungsangaben, gesetzt von rankFundings */
  benefitReason?: "bekommst" | "ausgeschlossen" | "zusaetzlich" | "voraussetzung" | "voraussetzung_fehlt";
  relevanceScore?: number;
}

/**
 * Alle Angebote, die für eine Altersgruppe in Frage kommen, unabhängig von den
 * übrigen Antworten. Der Fragebogen lädt sie nach der Altersfrage einmal, um
 * nach jedem Abschnitt die Zahl passender Angebote zu nennen. Die Ergebnisseite
 * nutzt dieselben Daten aus dem Zwischenspeicher und öffnet sich deshalb ohne
 * erneutes Laden.
 */
async function fetchFundingPool(ageAnswer?: string): Promise<Funding[]> {
  // Server: grober Altersfilter über min_age und max_age. Angebote ohne
  // gepflegte Altersfelder kommen immer mit.
  // Supabase liefert höchstens 1.000 Zeilen je Abfrage, deshalb seitenweise.
  const ageRange = ageAnswer ? getAgeRange(ageAnswer) : null;
  const { rows } = await fetchAllRows((from, to, withCount) => {
    let query = supabase
      .from('funding')
      .select('*', withCount ? { count: 'exact' } : undefined)
      .order('id')
      .range(from, to);
    if (ageRange) {
      query = query
        .or(`min_age.is.null,min_age.lte.${ageRange.maxAge}`)
        .or(`max_age.is.null,max_age.gte.${ageRange.minAge}`);
    }
    return query;
  });
  return (rows ?? []) as Funding[];
}

export const useFundingPool = (ageAnswer?: string, enabled = true) =>
  useQuery({
    queryKey: ['funding', 'pool', ageAnswer ?? 'alle'],
    queryFn: () => fetchFundingPool(ageAnswer),
    enabled,
    retry: 1,
    staleTime: 10 * 60 * 1000,
  });

export const useFundingResults = (answers?: UserAnswers) => {
  const ageAnswer = typeof answers?.alter === 'string' ? answers.alter : undefined;
  const pool = useFundingPool(ageAnswer);
  // Client: harte Kriterien (Alters-Tags, migrationsspezifische Angebote),
  // Passung zur Lebenslage, Punktzahl und Auffüllung. Der Aufrufer übergibt
  // nur Antworten des tatsächlich durchlaufenen Pfads (getActiveAnswers).
  // Ohne Antworten bleibt die Liste leer.
  const data = useMemo(() => {
    if (!pool.data) return undefined;
    if (!answers || pool.data.length === 0) return [];
    return rankFundings(pool.data, answers);
  }, [pool.data, answers]);
  return { data, isLoading: pool.isLoading, error: pool.error };
};
