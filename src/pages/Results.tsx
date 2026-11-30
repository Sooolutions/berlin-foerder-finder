
import { Component, ReactNode, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import Header from '@/components/layout/Header';
import Footer from '@/components/layout/Footer';
import { useFundingResults } from '@/hooks/useFundingResults';
import { useQuestionnaire } from '@/context/QuestionnaireContext';
import { Button } from '@/components/ui/button';
import { ArrowRight, Loader2 } from 'lucide-react';
import ResultsScreen from '@/components/results/ResultsScreen';
import { getActiveAnswers } from '@/utils/answerMappingUtils';
import { useFundingTranslations } from '@/hooks/useFundingTranslations';
import { tr } from '@/i18n/LanguageContext';
import type { Funding } from '@/hooks/useFundingResults';
import { computePath, SECTIONS } from '@/questionnaire/flow';
import { anliegenOf } from '@/questionnaire/anliegen';
import { QuickExit } from '@/components/questionnaire/QuestionnaireParts';

const NO_FUNDINGS: Funding[] = [];

// Catches render errors in the grid so the page never shows a blank white screen
class GridErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-red-50 border border-red-200 rounded-xl p-8 text-center">
          <p className="text-red-700 mb-4">{tr("Die Ergebnisliste konnte nicht geladen werden.")}</p>
          <a href="/" className="text-blue-600 hover:underline text-sm">
            {tr("Zur Startseite")}
          </a>
        </div>
      );
    }
    return this.props.children;
  }
}

/**
 * Hinweis für unvollständige Durchläufe, etwa nach „Schon jetzt Ergebnisse
 * ansehen“. Führt ohne Zwischenfrage zur ersten offenen Frage zurück.
 */
const ContinueBanner = ({ done, onContinue }: { done: number; onContinue: () => void }) => (
  <div
    style={{
      display: 'flex',
      flexWrap: 'wrap',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 12,
      padding: '14px 16px',
      borderRadius: 18,
      background: 'var(--md-surface)',
      border: '1px solid var(--md-line)',
      marginBottom: 18,
    }}
  >
    <div style={{ flex: '1 1 260px', minWidth: 0 }}>
      <div style={{ font: '700 15px var(--md-font)', color: 'var(--md-ink)' }}>
        {tr('Deine Treffer können noch genauer werden')}
      </div>
      <div style={{ font: '400 14px/1.45 var(--md-font)', color: 'var(--md-ink-3)', marginTop: 2 }}>
        {tr('Du hast {n} von {total} Abschnitten beantwortet. Mit den übrigen Fragen passen die Ergebnisse besser zu dir.', {
          n: done,
          total: SECTIONS.length,
        })}
      </div>
    </div>
    <button
      type="button"
      className="md-press"
      onClick={onContinue}
      style={{
        flex: 'none',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        border: 0,
        background: 'var(--md-ink)',
        color: '#fff',
        font: '700 14.5px var(--md-font)',
        padding: '11px 18px',
        borderRadius: 99,
        cursor: 'pointer',
      }}
    >
      {tr('Weiter beantworten')}
      <ArrowRight size={16} className="rtl:-scale-x-100" />
    </button>
  </div>
);

const Results = () => {
  const navigate = useNavigate();
  const { answers } = useQuestionnaire();
  // Nur Antworten des tatsächlich durchlaufenen Pfads zählen
  const activeAnswers = useMemo(() => getActiveAnswers(answers), [answers]);
  const { data: rawFundings, isLoading, error } = useFundingResults(activeAnswers);
  // Texte in der gewählten Sprache, Matching und Reihenfolge bleiben unverändert
  const translated = useFundingTranslations(rawFundings ?? NO_FUNDINGS);
  const fundings = rawFundings ? translated : rawFundings;
  // Unterbrochener Durchlauf: Wie viele Abschnitte sind schon geschafft?
  const path = useMemo(() => computePath(answers), [answers]);
  const unfinished = !path.complete && typeof answers.alter === 'string';
  const doneSections = path.current ? Math.max(0, SECTIONS.findIndex((x) => x.id === path.current!.section)) : 0;

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--md-paper)]">
        <Header />
        <main className="flex-grow container mx-auto px-4 py-12">
          <div className="flex flex-col items-center justify-center min-h-[400px] space-y-4">
            <Loader2 className="h-12 w-12 animate-spin text-blue-600" />
            <p className="text-lg text-gray-600">{tr("Wir durchsuchen alle verfügbaren Angebote für dich...")}</p>
            <p className="text-sm text-gray-500">{tr("Das dauert nur einen Moment")}</p>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--md-paper)]">
        <Header />
        <main className="flex-grow container mx-auto px-4 py-12">
          <div className="text-center my-12 max-w-md mx-auto">
            <div className="bg-red-50 border border-red-200 rounded-lg p-8">
              <p className="text-xl font-bold mb-4 text-red-800">{tr("Es ist ein Fehler aufgetreten")}</p>
              <p className="text-red-600 mb-6">{tr("Bitte versuche es später erneut.")}</p>
              <Button onClick={() => navigate('/')} className="bg-blue-600 hover:bg-blue-700">
                {tr("Neue Suche starten")}
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  if (!fundings || fundings.length === 0) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--md-paper)]">
        <Header />
        <main className="flex-grow container mx-auto px-4 py-12">
          <div className="text-center my-12 max-w-2xl mx-auto">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-8">
              <p className="text-xl font-bold mb-4 text-blue-800">{tr("Keine passenden Angebote gefunden")}</p>
              <p className="text-gray-600 mb-6">
                {tr("Versuche es mit anderen Kriterien oder kontaktiere direkt die Beratungsstellen.")}
              </p>
              <div className="flex flex-wrap gap-4 justify-center">
                <Button onClick={() => navigate('/')} className="bg-blue-600 hover:bg-blue-700">
                  {tr("Neue Suche starten")}
                </Button>
                <Button variant="outline" asChild>
                  <a
                    href="https://berlin.de/sen/soziales/themen/soziale-sicherung/"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {tr("Beratung finden")}
                  </a>
                </Button>
              </div>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--md-paper)] print:min-h-0 print:bg-white">
      <Header />
      <main className="flex-grow container mx-auto px-4 lg:px-8 py-8 print:max-w-none print:p-0">
        {anliegenOf(activeAnswers)?.quickExit && (
          <div className="print:hidden" style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
            <QuickExit />
          </div>
        )}
        {unfinished && (
          <div className="print:hidden">
            <ContinueBanner done={doneSections} onContinue={() => navigate('/questionnaire', { state: { resume: true } })} />
          </div>
        )}
        <GridErrorBoundary>
          <ResultsScreen fundings={fundings} answers={activeAnswers} />
        </GridErrorBoundary>
      </main>
      <Footer />
    </div>
  );
};

export default Results;
