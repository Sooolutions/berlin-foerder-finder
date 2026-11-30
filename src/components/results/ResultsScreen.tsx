import { useMemo, useState } from 'react';
import type { Funding } from '@/hooks/useFundingResults';
import type { UserAnswers } from '@/context/QuestionnaireContext';
import {
  arrangeResults,
  extractSelections,
  isMeaningfulTag,
  REST_GROUP_KEY,
  type ReasonGroup,
} from '@/utils/answerMappingUtils';
import { NO_ANSWER_TAGS } from "@/utils/tagConstants";
import DetailSheet from './DetailSheet';
import { ApplyButton, CategoryChip, CloseButton, DetailPanel, DetailRows } from './DetailParts';
import { categoryOf, r, schemeOf } from './resultsTheme';
import { useCountUp } from './useCountUp';
import PrintResults from './PrintResults';
import { tr } from '@/i18n/LanguageContext';

type Mode = 'overview' | 'story';

const FONT = 'var(--md-font)';
const DFONT = 'var(--md-font-display)';

/* ------------------------------------------------------------------ *
 * Umschalter: zeigt immer das Symbol der jeweils ANDEREN Ansicht
 * ------------------------------------------------------------------ */
const ModeToggle = ({ mode, onToggle, large = false }: { mode: Mode; onToggle: () => void; large?: boolean }) => (
  <button
    type="button"
    onClick={onToggle}
    aria-label={mode === 'overview' ? tr('Zur Story-Ansicht') : tr('Zur Übersicht')}
    title={mode === 'overview' ? tr('Story-Ansicht') : tr('Übersicht')}
    style={{
      width: large ? 46 : 40,
      height: large ? 46 : 40,
      flex: 'none',
      borderRadius: r(-3),
      border: '1px solid var(--md-line-strong)',
      background: '#fff',
      color: 'var(--md-ink-2)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: 'pointer',
    }}
  >
    {mode === 'overview' ? (
      <svg width={large ? 21 : 19} height={large ? 21 : 19} viewBox="0 0 18 18" fill="none">
        <rect x="4.6" y="1" width="8.8" height="16" rx="2.4" fill="currentColor" />
        <rect x="1" y="4.2" width="2.2" height="9.6" rx="1.1" fill="currentColor" opacity=".45" />
        <rect x="14.8" y="4.2" width="2.2" height="9.6" rx="1.1" fill="currentColor" opacity=".45" />
      </svg>
    ) : (
      <svg width={large ? 21 : 19} height={large ? 21 : 19} viewBox="0 0 18 18" fill="none">
        <rect x="1" y="1" width="6.6" height="6.6" rx="1.7" fill="currentColor" />
        <rect x="10.4" y="1" width="6.6" height="6.6" rx="1.7" fill="currentColor" opacity=".5" />
        <rect x="1" y="10.4" width="6.6" height="6.6" rx="1.7" fill="currentColor" opacity=".5" />
        <rect x="10.4" y="10.4" width="6.6" height="6.6" rx="1.7" fill="currentColor" />
      </svg>
    )}
  </button>
);

/* ------------------------------------------------------------------ *
 * Drucken: öffnet den Druckdialog, gedruckt wird die Druckfassung
 * (PrintResults) mit allen Angeboten statt der interaktiven Ansicht
 * ------------------------------------------------------------------ */
const PrintButton = ({ large = false }: { large?: boolean }) => (
  <button
    type="button"
    onClick={() => window.print()}
    aria-label={tr('Ergebnisse drucken')}
    title={tr('Ergebnisse drucken')}
    style={{
      height: large ? 46 : 40,
      minWidth: large ? 46 : 40,
      flex: 'none',
      padding: large ? '0 16px' : 0,
      borderRadius: r(-3),
      border: '1px solid var(--md-line-strong)',
      background: '#fff',
      color: 'var(--md-ink-2)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      font: `700 14px ${FONT}`,
      cursor: 'pointer',
    }}
  >
    <svg width={large ? 19 : 18} height={large ? 19 : 18} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M6 9V3h12v6" />
      <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
      <rect x="6" y="14" width="12" height="7" rx="1" />
    </svg>
    {large && <span style={{ font: 'inherit' }}>{tr('Drucken')}</span>}
  </button>
);

/* ------------------------------------------------------------------ *
 * Bezirksfilter und Chips mit den eigenen Antworten
 * ------------------------------------------------------------------ */
const BEZIRKE = [
  'Charlottenburg-Wilmersdorf',
  'Friedrichshain-Kreuzberg',
  'Lichtenberg',
  'Marzahn-Hellersdorf',
  'Mitte',
  'Neukölln',
  'Pankow',
  'Reinickendorf',
  'Spandau',
  'Steglitz-Zehlendorf',
  'Tempelhof-Schöneberg',
  'Treptow-Köpenick',
] as const;

const DISTRICT_KEY = 'resultsDistrict';

const readDistrict = (): string => {
  try {
    const saved = sessionStorage.getItem(DISTRICT_KEY) ?? '';
    return (BEZIRKE as readonly string[]).includes(saved) ? saved : '';
  } catch {
    return '';
  }
};

const DistrictSelect = ({ value, onChange, large = false }: { value: string; onChange: (v: string) => void; large?: boolean }) => {
  const active = value !== '';
  return (
    <label
      style={{
        position: 'relative',
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        padding: large ? '9px 14px' : '5px 10px',
        paddingInlineEnd: large ? 34 : 28,
        borderRadius: large ? 99 : r(-6),
        border: `1.5px solid ${active ? 'var(--md-brand)' : 'var(--md-line-strong)'}`,
        background: active ? 'var(--md-brand-tint)' : '#fff',
        color: active ? 'var(--md-brand-ink)' : 'var(--md-ink-2)',
        font: `700 ${large ? 14 : 11.5}px ${FONT}`,
        flex: 'none',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
      }}
    >
      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.4} aria-hidden="true">
        <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z" />
        <circle cx="12" cy="9.5" r="2.5" />
      </svg>
      <span style={{ font: 'inherit' }}>{value || tr('Alle Bezirke')}</span>
      <svg
        width="10"
        height="10"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        aria-hidden="true"
        style={{ position: 'absolute', insetInlineEnd: 10 }}
      >
        <path d="M6 9l6 6 6-6" />
      </svg>
      <select
        aria-label={tr("Nach Bezirk filtern")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%' }}
      >
        <option value="">{tr("Alle Bezirke")}</option>
        {BEZIRKE.map((b) => (
          <option key={b} value={b}>
            {b}
          </option>
        ))}
      </select>
    </label>
  );
};

const FilterBar = ({
  answers,
  district,
  onDistrictChange,
  sticky = false,
}: {
  answers: UserAnswers;
  district: string;
  onDistrictChange: (v: string) => void;
  /** Handy: klebt unter dem Header, eine Zeile zum Wischen, größere Flächen */
  sticky?: boolean;
}) =>
  sticky ? (
    <div
      className="md-sticky-filter"
      style={{
        position: 'sticky',
        top: 76,
        zIndex: 20,
        margin: '0 -16px 16px',
        padding: '10px 16px',
        background: 'color-mix(in srgb, var(--md-paper) 92%, transparent)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderBottom: '1px solid var(--md-line)',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        overflowX: 'auto',
        scrollbarWidth: 'none',
      }}
    >
      <DistrictSelect value={district} onChange={onDistrictChange} large />
      <AnswerChips answers={answers} large />
    </div>
  ) : (
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 7, marginBottom: 18 }}>
      <DistrictSelect value={district} onChange={onDistrictChange} />
      <AnswerChips answers={answers} />
    </div>
  );

const AnswerChips = ({ answers, large = false }: { answers: UserAnswers; large?: boolean }) => {
  // Alle Antworten des durchlaufenen Pfads, in Reihenfolge der Fragen.
  // Angaben, die nur als Rahmen dienen (Alter filtert hart, neutrale Antworten
  // wie „Deutsch“ oder „keine Beeinträchtigung“), erscheinen heller.
  // „Nichts davon“, „Möchte ich nicht sagen“ und „Weiß ich nicht“ sind keine Angaben
  // Das Thema steckt im Anliegen und erscheint nicht eigens
  const chips = extractSelections(answers).filter((c) => !(NO_ANSWER_TAGS as readonly string[]).includes(c.tag) && c.questionId !== 'thema');
  const seen = new Set<string>();
  const unique = chips.filter((c) => (seen.has(c.option) ? false : (seen.add(c.option), true)));
  // Auf dem Handy zuerst nur wenige Angaben, damit die Treffer sichtbar bleiben
  const [expanded, setExpanded] = useState(false);
  const isNarrow = typeof window !== 'undefined' && window.matchMedia?.('(max-width: 1023px)').matches;
  const LIMIT = 3;
  if (!unique.length) return null;
  // In der wischbaren Leiste stehen alle Antworten, sonst auf dem Handy zuerst wenige
  const shown = isNarrow && !expanded && !large ? unique.slice(0, LIMIT) : unique;
  const hiddenCount = unique.length - shown.length;

  return (
    <>
      {shown.map((c) => {
        // Das Anliegen zählt nicht als Tag für die Punkte, ist aber die wichtigste Antwort
        const meaningful = isMeaningfulTag(c.tag) || c.questionId === 'anliegen';
        return (
          <span
            key={`${c.questionId}:${c.option}`}
            title={c.assumed ? `${c.option}: ${tr('angenommen aus deinem Anliegen')}` : `${c.question} ${c.option}`}
            style={{
              font: `600 ${large ? 14 : 11.5}px ${FONT}`,
              padding: large ? '9px 14px' : '5px 10px',
              borderRadius: large ? 99 : r(-6),
              flex: 'none',
              background: meaningful ? 'var(--md-chip)' : 'var(--md-paper)',
              color: meaningful ? 'var(--md-ink-3)' : 'var(--md-ink-5)',
              border: `1px ${meaningful && !c.assumed ? 'solid' : 'dashed'} var(--md-line-strong)`,
              maxWidth: 260,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {c.option}
            {c.assumed ? ` · ${tr('angenommen')}` : ''}
          </span>
        );
      })}
      {hiddenCount > 0 && (
        <button
          type="button"
          onClick={() => setExpanded(true)}
          style={{
            font: `700 11.5px ${FONT}`,
            padding: '5px 10px',
            borderRadius: r(-6),
            background: 'var(--md-brand-tint)',
            color: 'var(--md-brand-ink)',
            border: 0,
            cursor: 'pointer',
          }}
        >
          +{hiddenCount} {tr('weitere')}
        </button>
      )}
    </>
  );
};

/* ------------------------------------------------------------------ *
 * Story-Karte (mobil) — gesättigte Farbe, ein Angebot pro Screen
 * ------------------------------------------------------------------ */
const StoryCard = ({ funding, onOpen }: { funding: Funding; onOpen: () => void }) => {
  const scheme = schemeOf(funding);
  const circle: React.CSSProperties = {
    width: 42,
    height: 42,
    borderRadius: '50%',
    background: 'rgba(255,255,255,.22)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 19,
    color: '#fff',
    cursor: 'pointer',
  };

  return (
    <div
      className="snap-start"
      style={{
        minHeight: '100%',
        boxSizing: 'border-box',
        padding: '32px 26px 30px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        background: `linear-gradient(160deg, ${scheme.g1}, ${scheme.g2})`,
        color: '#fff',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <CategoryChip funding={funding} label={categoryOf(funding)} onDark />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={circle}>♡</div>
          <div style={circle}>↗</div>
        </div>
      </div>

      <div>
        <div style={{ font: `var(--md-display-weight) 30px/1.1 ${DFONT}`, marginBottom: 10 }}>{funding.title}</div>
        <div style={{ font: `600 14px ${FONT}`, opacity: 0.75, marginBottom: 12 }}>
          {funding.organization}
        </div>
        <div style={{ font: `400 15px/1.55 ${FONT}`, opacity: 0.9, marginBottom: 18 }}>
          {funding.description}
        </div>
        {funding.amount && (
          <div
            style={{
              display: 'inline-block',
              font: `700 14px ${FONT}`,
              color: scheme.g2,
              background: '#fff',
              padding: '9px 15px',
              borderRadius: r(-5),
              marginBottom: 16,
            }}
          >
            {funding.amount}
          </div>
        )}
        <button
          type="button"
          onClick={onOpen}
          style={{
            width: '100%',
            border: 0,
            textAlign: 'center',
            font: `700 16px ${FONT}`,
            color: scheme.g2,
            background: '#fff',
            padding: 14,
            borderRadius: r(-2),
            cursor: 'pointer',
          }}
        >
          {tr('Details ansehen')}
        </button>
        <div style={{ textAlign: 'center', font: `600 12px ${FONT}`, opacity: 0.6, marginTop: 12 }}>
          ↑ weiter wischen
        </div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Aufklappbare Kachel (Desktop) — Klick auf die Kachel genügt
 * ------------------------------------------------------------------ */
const ExpandableCard = ({
  funding,
  isOpen,
  onToggle,
  onClose,
}: {
  funding: Funding;
  isOpen: boolean;
  onToggle: () => void;
  onClose: (e: React.MouseEvent) => void;
}) => {
  const scheme = schemeOf(funding);

  const base: React.CSSProperties = {
    background: scheme.cardBg,
    border: `1px solid ${scheme.cardBorder}`,
    borderRadius: r(2),
    cursor: 'pointer',
  };

  if (!isOpen) {
    return (
      <div
        onClick={onToggle}
        style={{ ...base, padding: 20, minHeight: 186, display: 'flex', flexDirection: 'column' }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <CategoryChip funding={funding} label={categoryOf(funding)} />
          <div style={{ font: `var(--md-display-weight) 20px/1.18 ${DFONT}`, color: 'var(--md-ink)', margin: '13px 0 7px' }}>
            {funding.title}
          </div>
          <div style={{ font: `400 13.5px/1.55 ${FONT}`, color: 'var(--md-ink-3)', flex: 1 }}>
            {funding.organization}
          </div>
          {funding.amount && (
            <div style={{ font: `700 14px ${FONT}`, color: scheme.accent, marginTop: 12 }}>
              {funding.amount}
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onToggle}
      style={{
        ...base,
        gridColumn: '1 / -1',
        padding: 28,
        boxShadow: '0 10px 34px rgba(0,0,0,.07)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 18 }}>
        <div>
          <CategoryChip funding={funding} label={categoryOf(funding)} />
          <div style={{ font: `var(--md-display-weight) 30px/1.12 ${DFONT}`, color: 'var(--md-ink)', margin: '14px 0 7px' }}>
            {funding.title}
          </div>
          <div style={{ font: `600 14px ${FONT}`, color: scheme.accent }}>{funding.organization}</div>
        </div>
        <CloseButton onClick={onClose} />
      </div>

      <div style={{ marginTop: 20 }}>
        <DetailPanel>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)',
              gap: 38,
              alignItems: 'start',
            }}
          >
            <div style={{ font: `400 16px/1.7 ${FONT}`, color: 'var(--md-ink-2)' }}>{funding.description}</div>
            <DetailRows funding={funding} />
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22 }}>
            <ApplyButton funding={funding} />
          </div>
        </DetailPanel>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Desktop-Story: eine Karte, wächst beim Klick in die Breite
 * ------------------------------------------------------------------ */
const DesktopStory = ({ fundings }: { fundings: Funding[] }) => {
  const [index, setIndex] = useState(0);
  const [open, setOpen] = useState(false);

  const funding = fundings[index];
  const scheme = schemeOf(funding);

  const step = (delta: number) => {
    setOpen(false);
    setIndex((prev) => (prev + delta + fundings.length) % fundings.length);
  };

  const arrow: React.CSSProperties = {
    width: 52,
    height: 52,
    flex: 'none',
    borderRadius: '50%',
    background: '#fff',
    border: '1px solid var(--md-line-strong)',
    fontSize: 24,
    color: 'var(--md-ink)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    cursor: 'pointer',
  };
  const circle: React.CSSProperties = {
    width: 42,
    height: 42,
    borderRadius: '50%',
    background: 'rgba(255,255,255,.22)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    fontSize: 19,
    color: '#fff',
    cursor: 'pointer',
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>
      <div style={{ font: `600 13px ${FONT}`, color: 'var(--md-ink-4)' }}>
        {tr('Fokus-Modus — ein Angebot nach dem anderen')}
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20, maxWidth: '100%' }}>
        <button type="button" onClick={() => step(-1)} style={{ ...arrow, border: '1px solid var(--md-line-strong)' }}>
          <span className="inline-block rtl:-scale-x-100">‹</span>
        </button>

        <div
          onClick={() => setOpen((prev) => !prev)}
          style={{
            width: open ? 820 : 520,
            maxWidth: '100%',
            minHeight: 376,
            boxSizing: 'border-box',
            borderRadius: r(4),
            padding: 32,
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: `linear-gradient(160deg, ${scheme.g1}, ${scheme.g2})`,
            color: '#fff',
            cursor: 'pointer',
            transition: 'width .4s cubic-bezier(.4,.85,.2,1)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <CategoryChip funding={funding} label={categoryOf(funding)} onDark />
            <div style={{ display: 'flex', gap: 10 }}>
              {open ? (
                <CloseButton
                  onDark
                  onClick={(e) => {
                    e.stopPropagation();
                    setOpen(false);
                  }}
                />
              ) : (
                <>
                  <div style={circle}>♡</div>
                  <div style={circle}>↗</div>
                </>
              )}
            </div>
          </div>

          <div>
            <div style={{ font: `var(--md-display-weight) 35px/1.08 ${DFONT}`, marginBottom: 12 }}>{funding.title}</div>
            <div style={{ font: `600 16px ${FONT}`, opacity: 0.75, marginBottom: 14 }}>
              {funding.organization}
            </div>

            {open ? (
              <DetailPanel>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)',
                    gap: 34,
                    alignItems: 'start',
                  }}
                >
                  <div style={{ font: `400 15.5px/1.7 ${FONT}`, color: 'var(--md-ink-2)' }}>
                    {funding.description}
                  </div>
                  <DetailRows funding={funding} />
                </div>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                  <ApplyButton funding={funding} />
                </div>
              </DetailPanel>
            ) : (
              <div>
                <div
                  style={{
                    font: `400 17px/1.6 ${FONT}`,
                    opacity: 0.9,
                    marginBottom: 22,
                    maxWidth: 460,
                  }}
                >
                  {funding.description}
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {funding.amount && (
                    <span
                      style={{
                        font: `700 15px ${FONT}`,
                        color: scheme.g2,
                        background: '#fff',
                        padding: '11px 18px',
                        borderRadius: r(-5),
                      }}
                    >
                      {funding.amount}
                    </span>
                  )}
                  <span
                    style={{
                      font: `700 15px ${FONT}`,
                      color: scheme.g2,
                      background: '#fff',
                      padding: '11px 18px',
                      borderRadius: r(-5),
                    }}
                  >
                    {tr('Details ansehen')} <span className="inline-block rtl:-scale-x-100">→</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>

        <button type="button" onClick={() => step(1)} style={arrow}>
          <span className="inline-block rtl:-scale-x-100">›</span>
        </button>
      </div>

      <div style={{ font: `700 14px ${FONT}`, color: 'var(--md-ink-4)' }}>
        {index + 1} / {fundings.length}
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Zeilen "Weil du … angeklickt hast"
 * ------------------------------------------------------------------ */
const VISIBLE_PER_ROW = 6;
const REST_KEY = REST_GROUP_KEY;

const reasonTitle = (group: ReasonGroup<Funding>) =>
  group.title
    ? tr(group.title)
    : group.key === REST_KEY ? tr('Weitere Angebote für deine Altersgruppe')
    : group.assumed ? tr('Weil wir „{option}“ annehmen', { option: group.option })
    : tr('Weil du „{option}“ angeklickt hast', { option: group.option });

const ReasonHeading = ({ group, large = false }: { group: ReasonGroup<Funding>; large?: boolean }) => (
  <div style={{ padding: large ? '0 0 14px' : '26px 0 8px' }}>
    <div style={{ font: `var(--md-display-weight) ${large ? 20 : 18}px/1.25 ${DFONT}`, color: 'var(--md-ink)' }}>{reasonTitle(group)}</div>
    {group.note && (
      <div style={{ font: `500 ${large ? 14 : 13}px/1.4 ${FONT}`, color: 'var(--md-ink-3)', marginTop: 4, maxWidth: 560 }}>{tr(group.note)}</div>
    )}
    <div style={{ font: `500 ${large ? 13 : 12}px ${FONT}`, color: 'var(--md-ink-4)', marginTop: 3 }}>
      {group.fundings.length} {group.fundings.length === 1 ? tr('passendes Angebot') : tr('passende Angebote')}
    </div>
  </div>
);

const RailCard = ({ funding, onOpen }: { funding: Funding; onOpen: () => void }) => {
  const scheme = schemeOf(funding);
  return (
    <div
      onClick={onOpen}
      className="snap-start md-lift"
      style={{
        flex: 'none',
        width: 178,
        height: 152,
        background: scheme.cardBg,
        border: `1px solid ${scheme.cardBorder}`,
        borderTop: `4px solid ${scheme.accent}`,
        borderRadius: r(),
        padding: 16,
        display: 'flex',
        flexDirection: 'column',
        cursor: 'pointer',
      }}
    >
      <CategoryChip funding={funding} label={categoryOf(funding)} />
      <div
        style={{
          font: `var(--md-display-weight) 17px/1.2 ${DFONT}`,
          color: 'var(--md-ink)',
          marginTop: 'auto',
          display: '-webkit-box',
          WebkitLineClamp: 3,
          WebkitBoxOrient: 'vertical',
          overflow: 'hidden',
        }}
      >
        {funding.title}
      </div>
      <div
        style={{
          font: `500 12px ${FONT}`,
          color: 'var(--md-ink-4)',
          marginTop: 5,
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {funding.organization}
      </div>
    </div>
  );
};

const MoreCard = ({ hidden, onClick }: { hidden: number; onClick: () => void }) => (
  <button
    type="button"
    onClick={onClick}
    className="snap-start"
    style={{
      flex: 'none',
      width: 120,
      height: 152,
      borderRadius: r(),
      border: '1px dashed var(--md-line-strong)',
      background: 'var(--md-paper)',
      color: 'var(--md-ink-2)',
      font: `700 14px/1.3 ${FONT}`,
      cursor: 'pointer',
    }}
  >
    +{hidden}
    <br />
    {tr('weitere')}
  </button>
);

/* ------------------------------------------------------------------ *
 * Hauptkomponente
 * ------------------------------------------------------------------ */
const ResultsScreen = ({ fundings: allFundings, answers }: { fundings: Funding[]; answers: UserAnswers }) => {
  // Bezirksfilter: berlinweite Angebote (ohne Bezirk) bleiben immer sichtbar,
  // bezirkliche Angebote nur im gewählten Bezirk.
  const [district, setDistrictState] = useState<string>(readDistrict);
  const setDistrict = (value: string) => {
    setDistrictState(value);
    try {
      if (value) sessionStorage.setItem(DISTRICT_KEY, value);
      else sessionStorage.removeItem(DISTRICT_KEY);
    } catch {
      /* Speicher nicht verfügbar, Filter gilt dann nur bis zum Neuladen */
    }
  };
  const fundings = useMemo(
    () =>
      district
        ? allFundings.filter((f) => !f.district || f.district.length === 0 || f.district.includes(district))
        : allFundings,
    [allFundings, district],
  );

  // Handy und Laptop haben getrennte Modi: mobil startet die Story-Ansicht
  // genauso ruhig in der Übersicht, kann aber unabhängig umgeschaltet werden.
  const [mobileMode, setMobileMode] = useState<Mode>('overview');
  const [desktopMode, setDesktopMode] = useState<Mode>('overview');

  const [sheetFunding, setSheetFunding] = useState<Funding | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const expand = (key: string) => setExpanded((prev) => new Set(prev).add(key));

  // Top-Treffer oben, darunter je angeklickter Antwort eine eigene Zeile.
  // Jedes Angebot erscheint genau einmal. Angebote ohne Bezug zu einer
  // Antwort (Auffüllung bei sehr wenigen Treffern) landen in einer Restzeile.
  // Harte Kriterien und Passung prüft bereits rankFundings. Die Liste ist
  // nach Relevanz sortiert. Oben stehen vier unterschiedliche Angebote,
  // nahezu gleiche aus anderen Bezirken rücken in die Zeilen darunter. Die
  // Anordnung teilt sich die Seite mit der Zwischenrückmeldung im Fragebogen.
  const { groups, ordered } = useMemo(() => arrangeResults(fundings, answers), [fundings, answers]);

  // Gezählt wird, was tatsächlich angezeigt wird
  const count = useCountUp(ordered.length);

  if (!ordered.length) {
    return (
      <div style={{ padding: '20px 0' }}>
        <FilterBar answers={answers} district={district} onDistrictChange={setDistrict} />
        <div style={{ textAlign: 'center', padding: '50px 20px', font: `500 16px ${FONT}`, color: 'var(--md-ink-3)' }}>
          {tr('Für deine Angaben haben wir noch keine passenden Angebote gefunden.')}
        </div>
      </div>
    );
  }

  const [hero, ...rest] = ordered;
  const ranked = rest.slice(0, 3);
  const heroScheme = schemeOf(hero);

  const toggleCard = (id: string) => setOpenId((prev) => (prev === id ? null : id));

  return (
    <>
      {/* ============================= HANDY ============================= */}
      <div className="lg:hidden print:hidden">
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '4px 0 14px',
            borderBottom: '1px solid var(--md-chip)',
            marginBottom: 16,
          }}
        >
          <div>
            <div style={{ font: `var(--md-display-weight) 23px ${DFONT}`, color: 'var(--md-ink)' }}>{tr('Deine Ergebnisse')}</div>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 7,
                font: `500 13px ${FONT}`,
                color: 'var(--md-ink-4)',
                marginTop: 4,
              }}
            >
              <span style={{ ...count.style, fontSize: 39, lineHeight: 1, transformOrigin: 'left bottom' }}>
                {count.value}
              </span>
              <span style={{ font: 'inherit' }}>
                {district ? tr('Angebote passen zu dir in {district}', { district }) : tr('Angebote passen zu dir')}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
            <PrintButton />
            <ModeToggle mode={mobileMode} onToggle={() => setMobileMode(mobileMode === 'overview' ? 'story' : 'overview')} />
          </div>
        </div>

        {mobileMode === 'overview' ? (
          <div>
            <FilterBar answers={answers} district={district} onDistrictChange={setDistrict} sticky />

            {/* Top-Treffer */}
            <div
              onClick={() => setSheetFunding(hero)}
              style={{
                borderRadius: r(3),
                padding: 22,
                background: heroScheme.heroBg,
                color: heroScheme.ink,
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
              }}
            >
              <CategoryChip funding={hero} label={tr('Top-Treffer')} />
              <div style={{ font: `var(--md-display-weight) 25px/1.14 ${DFONT}`, margin: '13px 0 8px' }}>{hero.title}</div>
              <div style={{ font: `400 14px/1.55 ${FONT}`, opacity: 0.78, marginBottom: 16 }}>
                {hero.description}
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                {hero.amount && (
                  <span
                    style={{
                      font: `700 14px ${FONT}`,
                      color: heroScheme.ink,
                      background: 'rgba(255,255,255,.75)',
                      border: '1px solid rgba(0,0,0,.05)',
                      padding: '9px 14px',
                      borderRadius: r(-5),
                    }}
                  >
                    {hero.amount}
                  </span>
                )}
                <span
                  style={{
                    font: `700 14px ${FONT}`,
                    color: '#fff',
                    background: heroScheme.accent,
                    padding: '9px 16px',
                    borderRadius: r(-5),
                  }}
                >
                  {tr('Details')} <span className="inline-block rtl:-scale-x-100">→</span>
                </span>
              </div>
            </div>

            {/* Weitere Top-Treffer */}
            {ranked.length > 0 && (
              <>
                <div style={{ font: `var(--md-display-weight) 18px ${DFONT}`, color: 'var(--md-ink)', padding: '24px 0 11px' }}>
                  {tr('Weitere Top-Treffer')}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {ranked.map((funding, i) => {
                    const scheme = schemeOf(funding);
                    return (
                      <div
                        key={funding.id}
                        onClick={() => setSheetFunding(funding)}
                        className="md-rise"
                        style={{
                          ['--md-delay' as string]: `${80 + i * 60}ms`,
                          display: 'flex',
                          gap: 13,
                          alignItems: 'flex-start',
                          padding: 14,
                          border: `1px solid ${scheme.cardBorder}`,
                          background: scheme.cardBg,
                          borderRadius: r(-2),
                          cursor: 'pointer',
                        }}
                      >
                        <div
                          style={{
                            width: 32,
                            height: 32,
                            flex: 'none',
                            borderRadius: r(-5),
                            background: 'rgba(255,255,255,.75)',
                            color: scheme.accent,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            font: `var(--md-display-weight) 15px ${DFONT}`,
                          }}
                        >
                          {i + 2}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {/* Kategorie über dem Titel, damit der Titel die ganze Breite hat */}
                          <div style={{ marginBottom: 6 }}>
                            <CategoryChip funding={funding} label={categoryOf(funding)} />
                          </div>
                          <div style={{ font: `var(--md-display-weight) 16px/1.25 ${DFONT}`, color: 'var(--md-ink)' }}>{funding.title}</div>
                          <div style={{ font: `500 13px/1.4 ${FONT}`, color: 'var(--md-ink-4)', marginTop: 4 }}>
                            {funding.organization}
                            {funding.amount ? ` · ${funding.amount}` : ''}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Je angeklickter Antwort eine Reihe */}
            {groups.map((group) => {
              const visible = expanded.has(group.key) ? group.fundings : group.fundings.slice(0, VISIBLE_PER_ROW);
              const hidden = group.fundings.length - visible.length;
              return (
                <section key={group.key}>
                  <ReasonHeading group={group} />
                  <div
                    className="snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
                    style={{ display: 'flex', gap: 12, overflowX: 'auto', padding: '2px 0 12px', scrollbarWidth: 'none' }}
                  >
                    {visible.map((funding) => (
                      <RailCard key={funding.id} funding={funding} onOpen={() => setSheetFunding(funding)} />
                    ))}
                    {hidden > 0 && <MoreCard hidden={hidden} onClick={() => expand(group.key)} />}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div
            className="snap-y snap-mandatory [&::-webkit-scrollbar]:hidden"
            style={{
              height: 'calc(100vh - 210px)',
              overflowY: 'auto',
              borderRadius: r(2),
              overflowX: 'hidden',
              scrollbarWidth: 'none',
            }}
          >
            {ordered.map((funding) => (
              <StoryCard key={funding.id} funding={funding} onOpen={() => setSheetFunding(funding)} />
            ))}
          </div>
        )}
      </div>

      {/* ============================ LAPTOP ============================ */}
      <div className="hidden lg:block print:hidden">
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            gap: 16,
            marginBottom: 20,
          }}
        >
          <div>
            <div
              style={{
                font: `600 13px ${FONT}`,
                letterSpacing: '.04em',
                textTransform: 'uppercase',
                color: 'var(--md-brand)',
              }}
            >
              {tr('Deine Ergebnisse')}
            </div>
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 16,
                font: `var(--md-display-weight) 32px ${DFONT}`,
                color: 'var(--md-ink)',
                marginTop: 3,
              }}
            >
              <span style={{ ...count.style, fontSize: 96, lineHeight: 0.95, transformOrigin: 'left bottom' }}>
                {count.value}
              </span>
              <span style={{ font: 'inherit' }}>
                {tr('Angebote passen zu dir')}
                {district && (
                  <span style={{ display: 'block', font: `600 16px ${FONT}`, color: 'var(--md-ink-4)', marginTop: 4 }}>
                    {tr('berlinweit und in {district}', { district })}
                  </span>
                )}
              </span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, flex: 'none' }}>
            <PrintButton large />
            <ModeToggle
              large
              mode={desktopMode}
              onToggle={() => setDesktopMode(desktopMode === 'overview' ? 'story' : 'overview')}
            />
          </div>
        </div>

        {desktopMode === 'overview' ? (
          <div>
            <FilterBar answers={answers} district={district} onDistrictChange={setDistrict} />

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: openId === hero.id ? '1fr' : 'minmax(0, 1.25fr) minmax(0, 1fr)',
                gap: 20,
                marginBottom: 32,
                alignItems: 'start',
              }}
            >
              {/* Top-Treffer — klappt an Ort und Stelle auf */}
              <div
                onClick={() => toggleCard(hero.id)}
                className="md-rise md-lift"
                style={{
                  borderRadius: r(3),
                  padding: openId === hero.id ? 28 : '30px 32px',
                  background: heroScheme.heroBg,
                  color: heroScheme.ink,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: openId === hero.id ? undefined : 270,
                  cursor: 'pointer',
                }}
              >
                {openId === hero.id ? (
                  <div>
                    <div
                      style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 18 }}
                    >
                      <div>
                        <CategoryChip funding={hero} label={tr('Top-Treffer')} />
                        <div style={{ font: `var(--md-display-weight) 32px/1.1 ${DFONT}`, color: 'var(--md-ink)', margin: '14px 0 7px' }}>
                          {hero.title}
                        </div>
                        <div style={{ font: `600 14px ${FONT}`, color: heroScheme.accent }}>
                          {hero.organization}
                        </div>
                      </div>
                      <CloseButton
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenId(null);
                        }}
                      />
                    </div>
                    <div style={{ marginTop: 20 }}>
                      <DetailPanel>
                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'minmax(0, 1.1fr) minmax(0, 1fr)',
                            gap: 38,
                            alignItems: 'start',
                          }}
                        >
                          <div style={{ font: `400 16px/1.7 ${FONT}`, color: 'var(--md-ink-2)' }}>
                            {hero.description}
                          </div>
                          <DetailRows funding={hero} />
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 22 }}>
                          <ApplyButton funding={hero} />
                        </div>
                      </DetailPanel>
                    </div>
                  </div>
                ) : (
                  <div
                    style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', flex: 1 }}
                  >
                    <CategoryChip funding={hero} label={tr('Top-Treffer')} />
                    <div>
                      <div style={{ font: `var(--md-display-weight) 33px/1.1 ${DFONT}`, margin: '0 0 10px' }}>{hero.title}</div>
                      <div
                        style={{ font: `400 16px/1.6 ${FONT}`, opacity: 0.78, marginBottom: 22, maxWidth: 420 }}
                      >
                        {hero.description}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                        {hero.amount && (
                          <span
                            style={{
                              font: `700 15px ${FONT}`,
                              color: heroScheme.ink,
                              background: 'rgba(255,255,255,.75)',
                              border: '1px solid rgba(0,0,0,.05)',
                              padding: '10px 16px',
                              borderRadius: r(-5),
                            }}
                          >
                            {hero.amount}
                          </span>
                        )}
                        <span
                          style={{
                            font: `700 15px ${FONT}`,
                            color: '#fff',
                            background: heroScheme.accent,
                            padding: '10px 18px',
                            borderRadius: r(-5),
                          }}
                        >
                          {tr('Details ansehen')} <span className="inline-block rtl:-scale-x-100">→</span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Rangliste — jede Zeile klappt an Ort und Stelle auf */}
              {openId !== hero.id && ranked.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ font: `var(--md-display-weight) 17px ${DFONT}`, color: 'var(--md-ink)' }}>{tr('Weitere Top-Treffer')}</div>
                  {ranked.map((funding, i) => {
                    const scheme = schemeOf(funding);
                    const isOpen = openId === funding.id;
                    return (
                      <div
                        key={funding.id}
                        onClick={() => toggleCard(funding.id)}
                        className="md-rise md-lift"
                        style={{
                          ['--md-delay' as string]: `${120 + i * 70}ms`,
                          padding: isOpen ? 18 : 14,
                          border: `1px solid ${scheme.cardBorder}`,
                          background: scheme.cardBg,
                          borderRadius: r(-2),
                          cursor: 'pointer',
                          boxShadow: isOpen ? '0 8px 26px rgba(0,0,0,.07)' : undefined,
                        }}
                      >
                        <div style={{ display: 'flex', gap: 13, alignItems: isOpen ? 'flex-start' : 'center' }}>
                          <div
                            style={{
                              width: 32,
                              height: 32,
                              flex: 'none',
                              borderRadius: r(-5),
                              background: 'rgba(255,255,255,.75)',
                              color: scheme.accent,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              font: `var(--md-display-weight) 15px ${DFONT}`,
                            }}
                          >
                            {i + 2}
                          </div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div style={{ font: `var(--md-display-weight) ${isOpen ? 19 : 16}px/1.25 ${DFONT}`, color: 'var(--md-ink)' }}>
                              {funding.title}
                            </div>
                            <div
                              style={{
                                font: `${isOpen ? 600 : 500} 12.5px ${FONT}`,
                                color: isOpen ? scheme.accent : 'var(--md-ink-4)',
                                marginTop: 4,
                              }}
                            >
                              {funding.organization}
                              {!isOpen && funding.amount ? ` · ${funding.amount}` : ''}
                            </div>
                          </div>
                          {isOpen ? (
                            <CloseButton
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenId(null);
                              }}
                            />
                          ) : (
                            <CategoryChip funding={funding} label={categoryOf(funding)} />
                          )}
                        </div>

                        {isOpen && (
                          <div style={{ marginTop: 16 }}>
                            <DetailPanel>
                              <div
                                style={{
                                  font: `400 14.5px/1.65 ${FONT}`,
                                  color: 'var(--md-ink-2)',
                                  paddingBottom: 18,
                                  borderBottom: '1px solid var(--md-line)',
                                }}
                              >
                                {funding.description}
                              </div>
                              <div style={{ paddingTop: 18 }}>
                                <DetailRows funding={funding} />
                              </div>
                              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 20 }}>
                                <ApplyButton funding={funding} />
                              </div>
                            </DetailPanel>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {groups.map((group) => {
              const visible = expanded.has(group.key) ? group.fundings : group.fundings.slice(0, VISIBLE_PER_ROW);
              const hidden = group.fundings.length - visible.length;
              return (
                <section key={group.key} style={{ marginBottom: 36 }}>
                  <ReasonHeading group={group} large />
                  <div
                    style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
                      gap: 16,
                      alignItems: 'start',
                    }}
                  >
                    {visible.map((funding) => (
                      <ExpandableCard
                        key={funding.id}
                        funding={funding}
                        isOpen={openId === funding.id}
                        onToggle={() => toggleCard(funding.id)}
                        onClose={(e) => {
                          e.stopPropagation();
                          setOpenId(null);
                        }}
                      />
                    ))}
                  </div>
                  {hidden > 0 && (
                    <button
                      type="button"
                      onClick={() => expand(group.key)}
                      style={{
                        marginTop: 14,
                        padding: '10px 18px',
                        borderRadius: r(-3),
                        border: '1px solid var(--md-line-strong)',
                        background: '#fff',
                        color: 'var(--md-ink-2)',
                        font: `700 14px ${FONT}`,
                        cursor: 'pointer',
                      }}
                    >
                      {tr('Alle {n} anzeigen', { n: group.fundings.length })}
                    </button>
                  )}
                </section>
              );
            })}
          </div>
        ) : (
          <DesktopStory fundings={ordered} />
        )}
      </div>

      {/* Druckfassung: auf dem Bildschirm unsichtbar */}
      <PrintResults ordered={ordered} groups={groups} answers={answers} district={district} reasonTitle={reasonTitle} />

      {/* Bottom-Sheet nur mobil */}
      <DetailSheet funding={sheetFunding} onClose={() => setSheetFunding(null)} />
    </>
  );
};

export default ResultsScreen;
