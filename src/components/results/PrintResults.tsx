import type { Funding } from '@/hooks/useFundingResults';
import type { UserAnswers } from '@/context/QuestionnaireContext';
import { extractSelections, type ReasonGroup } from '@/utils/answerMappingUtils';
import { NO_ANSWER_TAGS } from '@/utils/tagConstants';
import { categoryOf, rowsOf } from './resultsTheme';
import { getLang, tr } from '@/i18n/LanguageContext';

/**
 * Druckfassung der Ergebnisseite. Auf dem Bildschirm unsichtbar, beim Drucken
 * ersetzt sie die interaktive Ansicht. Alle Angebote stehen vollständig
 * untereinander, ohne Karussells, eingeklappte Karten oder Farbflächen, und
 * die Links erscheinen als lesbare Adressen, damit das Blatt auch ohne
 * Bildschirm nutzbar ist (etwa im Beratungsgespräch).
 */

const LOCALES: Record<string, string> = { de: 'de-DE', en: 'en-GB', tr: 'tr-TR', ar: 'ar', uk: 'uk-UA' };

const prettyUrl = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

const PrintEntry = ({ funding, n }: { funding: Funding; n: number }) => (
  <article className="md-print-entry">
    <div className="md-print-meta">
      {n}. {categoryOf(funding)}
      {funding.district && funding.district.length > 0 ? ` · ${funding.district.join(', ')}` : ''}
    </div>
    <h3>{funding.title}</h3>
    <div className="md-print-org">{funding.organization}</div>
    {funding.description && <p>{funding.description}</p>}
    <dl>
      {rowsOf(funding).map((row) => (
        <div key={row.label}>
          <dt>{row.label}</dt>
          <dd>{row.value}</dd>
        </div>
      ))}
      {funding.url && (
        <div>
          <dt>{tr('Webseite')}</dt>
          <dd className="md-print-url">{prettyUrl(funding.url)}</dd>
        </div>
      )}
    </dl>
  </article>
);

const PrintResults = ({
  ordered,
  groups,
  answers,
  district,
  reasonTitle,
}: {
  ordered: Funding[];
  groups: ReasonGroup<Funding>[];
  answers: UserAnswers;
  district: string;
  reasonTitle: (group: ReasonGroup<Funding>) => string;
}) => {
  const top = ordered.slice(0, 4);
  const topIds = new Set(top.map((f) => f.id));
  // Jedes Angebot genau einmal, fortlaufend nummeriert wie auf dem Bildschirm
  const sections = groups
    .map((g) => ({ group: g, fundings: g.fundings.filter((f) => !topIds.has(f.id)) }))
    .filter((s) => s.fundings.length > 0);

  const selections = extractSelections(answers).filter(
    (c) => !(NO_ANSWER_TAGS as readonly string[]).includes(c.tag),
  );
  const options = [...new Set(selections.map((c) => c.option))];

  let date = '';
  try {
    date = new Date().toLocaleDateString(LOCALES[getLang()] ?? 'de-DE', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  } catch {
    date = new Date().toISOString().slice(0, 10);
  }

  let n = 0;
  const total = top.length + sections.reduce((sum, s) => sum + s.fundings.length, 0);

  return (
    <div className="md-print-only">
      <div className="md-print-head">
        <div className="md-print-brand">MehrDrin</div>
        <h1>{tr('Deine Ergebnisse')}</h1>
        <div className="md-print-sub">
          {total} {tr('Angebote passen zu dir')}
          {district ? ` · ${tr('berlinweit und in {district}', { district })}` : ''}
        </div>
        <div className="md-print-sub">{tr('Erstellt am {date} auf mehrdrin-berlin.de', { date })}</div>
        {options.length > 0 && (
          <div className="md-print-answers">
            <strong>{tr('Deine Angaben')}</strong> {options.join(' · ')}
          </div>
        )}
      </div>

      <section>
        <h2>{tr('Top-Treffer')}</h2>
        {top.map((f) => (
          <PrintEntry key={f.id} funding={f} n={++n} />
        ))}
      </section>

      {sections.map(({ group, fundings }) => (
        <section key={group.key}>
          <h2>{reasonTitle(group)}</h2>
          {fundings.map((f) => (
            <PrintEntry key={f.id} funding={f} n={++n} />
          ))}
        </section>
      ))}

      <div className="md-print-foot">
        {tr('Alle Angaben ohne Gewähr. Bedingungen können sich ändern, bitte prüfe die Details auf der Webseite des Angebots.')}
      </div>
    </div>
  );
};

export default PrintResults;
