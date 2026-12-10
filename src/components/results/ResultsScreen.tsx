import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, GalleryVerticalEnd, LayoutGrid, Printer } from 'lucide-react';
import type { Funding } from '@/hooks/useFundingResults';
import type { UserAnswers } from '@/context/QuestionnaireContext';
import {
  arrangeResults,
  extractSelections,
  HINT_GROUP_KEY,
  isMeaningfulTag,
  REST_GROUP_KEY,
  type ReasonGroup,
} from '@/utils/answerMappingUtils';
import { NO_ANSWER_TAGS } from '@/utils/tagConstants';
import DetailSheet, { type DetailState } from './DetailSheet';
import { CategoryChip, IconButton } from './DetailParts';
import { HeroCard, OfferTile, RailCard, RankRow } from './OfferCards';
import { categoryOf, keepDash, schemeOf } from './resultsTheme';
import { useCountUp } from './useCountUp';
import PrintResults from './PrintResults';
import { getLang, isRtl, tr } from '@/i18n/LanguageContext';

type Mode = 'overview' | 'story';

const FONT = 'var(--md-font)';
const DFONT = 'var(--md-font-display)';

/** Abstand, den Abschnitte beim Anspringen unter Kopfleiste und Sprungleiste lassen */
const SECTION_OFFSET = 168;

/* ------------------------------------------------------------------ *
 * Bedienelemente oben: Bezirk, Drucken, Ansicht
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

const DistrictSelect = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
  <label className={`md-pill-btn${value ? ' is-active' : ''}`} style={{ position: 'relative', paddingInlineEnd: 34 }}>
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.3} aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5a7 7 0 1 1 14 0C19 14.8 12 21 12 21z" />
      <circle cx="12" cy="9.5" r="2.5" />
    </svg>
    <span>{value || tr('Alle Bezirke')}</span>
    <svg
      width="11"
      height="11"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      aria-hidden="true"
      style={{ position: 'absolute', insetInlineEnd: 14 }}
    >
      <path d="M6 9l6 6 6-6" />
    </svg>
    <select
      aria-label={tr('Nach Bezirk filtern')}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer', width: '100%' }}
    >
      <option value="">{tr('Alle Bezirke')}</option>
      {BEZIRKE.map((b) => (
        <option key={b} value={b}>
          {b}
        </option>
      ))}
    </select>
  </label>
);

/* Gedruckt wird die Druckfassung (PrintResults) mit allen Angeboten */
const PrintButton = ({ compact = false }: { compact?: boolean }) =>
  compact ? (
    <IconButton label={tr('Ergebnisse drucken')} onClick={() => window.print()}>
      <Printer size={18} strokeWidth={2.2} aria-hidden="true" />
    </IconButton>
  ) : (
    <button type="button" className="md-pill-btn" onClick={() => window.print()} title={tr('Ergebnisse drucken')}>
      <Printer size={17} strokeWidth={2.2} aria-hidden="true" />
      {tr('Drucken')}
    </button>
  );

const ModeSwitch = ({ mode, onChange }: { mode: Mode; onChange: (m: Mode) => void }) => (
  <div className="md-seg" role="group" aria-label={tr('Ansicht')}>
    <button type="button" aria-pressed={mode === 'overview'} onClick={() => onChange('overview')}>
      <LayoutGrid size={16} strokeWidth={2.2} aria-hidden="true" />
      {tr('Übersicht')}
    </button>
    <button type="button" aria-pressed={mode === 'story'} onClick={() => onChange('story')}>
      <GalleryVerticalEnd size={16} strokeWidth={2.2} aria-hidden="true" />
      {tr('Story-Ansicht')}
    </button>
  </div>
);

/* ------------------------------------------------------------------ *
 * Überschrift: ein Satz mit der Zahl, darunter der gelbe Strich der Startseite
 * ------------------------------------------------------------------ */
const PageTitle = ({
  count,
  total,
  compact = false,
}: {
  count: ReturnType<typeof useCountUp>;
  /** Endwert, damit die Zeile beim Hochzählen nicht springt */
  total: number;
  compact?: boolean;
}) => (
  <div style={{ position: 'relative', display: 'inline-block', paddingBottom: compact ? 12 : 18, maxWidth: '100%' }}>
    <h1
      style={{
        margin: 0,
        font: `800 ${compact ? 'clamp(27px, 7.6vw, 34px)' : 'clamp(38px, 3.4vw, 54px)'}/1.02 ${DFONT}`,
        letterSpacing: '-0.035em',
        color: 'var(--md-ink)',
      }}
    >
      <span
        style={{
          ...count.style,
          color: 'inherit',
          fontWeight: 'inherit',
          fontVariantNumeric: 'tabular-nums',
          // Während des Zählens Platz für die Endzahl halten, danach zählt die echte Breite
          minWidth: count.done ? undefined : `${String(total).length * 0.6}em`,
          textAlign: 'end',
          transformOrigin: isRtl(getLang()) ? 'right bottom' : 'left bottom',
        }}
      >
        {count.value}
      </span>{' '}
      {tr('Angebote passen zu dir')}
    </h1>
    <svg
      className="md-stroke rtl:-scale-x-100"
      aria-hidden="true"
      viewBox="0 0 420 24"
      preserveAspectRatio="none"
      style={{ position: 'absolute', bottom: 0, insetInlineStart: 0, width: '56%', maxWidth: 400, height: compact ? 12 : 17 }}
    >
      <path
        d="M4 16 C 80 4, 160 6, 230 12 S 360 20, 416 8"
        pathLength={1}
        fill="none"
        stroke="var(--md-sun)"
        strokeWidth={9}
        strokeLinecap="round"
      />
    </svg>
  </div>
);

/* ------------------------------------------------------------------ *
 * Eigene Antworten als Chips
 * ------------------------------------------------------------------ */
const AnswerChips = ({ answers }: { answers: UserAnswers }) => {
  // Alle Antworten des durchlaufenen Pfads, in Reihenfolge der Fragen.
  // Angaben, die nur als Rahmen dienen (Alter filtert hart, neutrale Antworten
  // wie „keine Beeinträchtigung“), erscheinen heller. „Nichts davon“, „Möchte
  // ich nicht sagen“ und „Weiß ich nicht“ sind keine Angaben. Das Thema steckt
  // im Anliegen und erscheint nicht eigens.
  const chips = extractSelections(answers).filter(
    (c) => !(NO_ANSWER_TAGS as readonly string[]).includes(c.tag) && c.questionId !== 'thema',
  );
  const seen = new Set<string>();
  const unique = chips.filter((c) => (seen.has(c.option) ? false : (seen.add(c.option), true)));
  if (!unique.length) return null;

  return (
    <>
      {unique.map((c) => {
        // Das Anliegen zählt nicht als Tag für die Punkte, ist aber die wichtigste Antwort
        const meaningful = isMeaningfulTag(c.tag) || c.questionId === 'anliegen';
        return (
          <span
            key={`${c.questionId}:${c.option}`}
            title={c.assumed ? `${c.option}: ${tr('angenommen aus deinem Anliegen')}` : `${c.question} ${c.option}`}
            className={`md-answer${meaningful ? '' : ' is-frame'}${c.assumed ? ' is-assumed' : ''}`}
          >
            {c.option}
            {c.assumed && <span style={{ fontWeight: 500, color: 'var(--md-ink-4)' }}>({tr('angenommen')})</span>}
          </span>
        );
      })}
    </>
  );
};

/* Handy: Bezirk und Antworten in einer Leiste zum Wischen, klebt unter dem Header */
const StickyFilterBar = ({
  answers,
  district,
  onDistrictChange,
}: {
  answers: UserAnswers;
  district: string;
  onDistrictChange: (v: string) => void;
}) => (
  <div
    className="md-sticky-filter"
    style={{
      position: 'sticky',
      top: 76,
      zIndex: 20,
      margin: '0 -16px',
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
    <DistrictSelect value={district} onChange={onDistrictChange} />
    <AnswerChips answers={answers} />
  </div>
);

/* ------------------------------------------------------------------ *
 * Gruppen „Weil du … angeklickt hast“
 * ------------------------------------------------------------------ */
const VISIBLE_PER_ROW = 6;

const reasonTitle = (group: ReasonGroup<Funding>) =>
  group.title
    ? tr(group.title)
    : group.key === REST_GROUP_KEY
      ? tr('Weitere Angebote für deine Altersgruppe')
      : group.assumed
        ? tr('Weil wir „{option}“ annehmen', { option: group.option })
        : tr('Weil du „{option}“ angeklickt hast', { option: group.option });

/** Kurzname einer Gruppe für die Sprungleiste */
const navLabel = (group: ReasonGroup<Funding>) =>
  group.key === HINT_GROUP_KEY
    ? tr('Steht dir vielleicht zu')
    : group.key === REST_GROUP_KEY
      ? tr('Weitere Angebote')
      : group.title
        ? tr(group.title)
        : group.option;

const countLabel = (n: number) => `${n} ${n === 1 ? tr('passendes Angebot') : tr('passende Angebote')}`;

const ReasonHeading = ({ group, id, compact = false }: { group: ReasonGroup<Funding>; id?: string; compact?: boolean }) => (
  <div
    style={{
      display: 'flex',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      gap: 24,
      marginBottom: compact ? 12 : 20,
    }}
  >
    <div style={{ minWidth: 0 }}>
      <h2
        id={id}
        style={{
          margin: 0,
          font: `800 ${compact ? 19 : 27}px/1.16 ${DFONT}`,
          letterSpacing: compact ? '-0.02em' : '-0.028em',
          color: 'var(--md-ink)',
        }}
      >
        {reasonTitle(group)}
      </h2>
      {group.note && (
        <p style={{ margin: '7px 0 0', maxWidth: 660, font: `400 ${compact ? 14 : 15.5}px/1.5 ${FONT}`, color: 'var(--md-ink-3)' }}>
          {tr(group.note)}
        </p>
      )}
      {compact && (
        <div style={{ marginTop: 4, font: `500 12.5px ${FONT}`, color: 'var(--md-ink-4)' }}>{countLabel(group.fundings.length)}</div>
      )}
    </div>
    {!compact && (
      <div style={{ flex: 'none', paddingBottom: 4, font: `600 14px ${FONT}`, color: 'var(--md-ink-4)' }}>
        {countLabel(group.fundings.length)}
      </div>
    )}
  </div>
);

/* ------------------------------------------------------------------ *
 * Sprungleiste (Computer): klebt beim Scrollen oben, zeigt den Abschnitt,
 * in dem man gerade ist, und führt per Klick zu jedem anderen
 * ------------------------------------------------------------------ */
interface NavItem {
  id: string;
  label: string;
  count: number;
}

const GroupNav = ({ items }: { items: NavItem[] }) => {
  const [active, setActive] = useState(items[0]?.id ?? '');
  const navRef = useRef<HTMLElement>(null);
  const ids = items.map((item) => item.id).join('|');

  useEffect(() => {
    let raf = 0;
    const list = ids.split('|');
    const update = () => {
      raf = 0;
      // Aktiv ist der letzte Abschnitt, dessen Anfang das obere Drittel erreicht hat
      const line = Math.max(SECTION_OFFSET + 24, window.innerHeight * 0.4);
      let current = list[0] ?? '';
      for (const id of list) {
        const el = document.getElementById(id);
        if (el && el.getBoundingClientRect().top <= line) current = id;
      }
      setActive(current);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(raf);
    };
  }, [ids]);

  // Den aktiven Eintrag in der Leiste sichtbar halten, falls sie überläuft
  useEffect(() => {
    const nav = navRef.current;
    const pill = nav?.querySelector<HTMLElement>('[aria-current="true"]');
    if (!nav || !pill || nav.scrollWidth <= nav.clientWidth) return;
    const nr = nav.getBoundingClientRect();
    const pr = pill.getBoundingClientRect();
    if (pr.left < nr.left + 12 || pr.right > nr.right - 12) {
      nav.scrollBy({ left: pr.left + pr.width / 2 - (nr.left + nr.width / 2), behavior: 'smooth' });
    }
  }, [active]);

  const jump = (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    const el = document.getElementById(id);
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <nav ref={navRef} className="md-groupnav" aria-label={tr('Abschnitte der Ergebnisse')}>
      {items.map((item) => (
        <a key={item.id} href={`#${item.id}`} aria-current={item.id === active ? 'true' : undefined} onClick={(e) => jump(e, item.id)}>
          <span>{item.label}</span>
          <span className="md-count">{item.count}</span>
        </a>
      ))}
    </nav>
  );
};

/* ------------------------------------------------------------------ *
 * Story-Karte (Handy): gesättigte Farbe, ein Angebot pro Bildschirm
 * ------------------------------------------------------------------ */
const StoryCard = ({ funding, onOpen }: { funding: Funding; onOpen: () => void }) => {
  const scheme = schemeOf(funding);
  return (
    <div
      className="snap-start"
      style={{
        minHeight: '100%',
        boxSizing: 'border-box',
        padding: '30px 24px 26px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: 24,
        background: `linear-gradient(160deg, ${scheme.g1}, ${scheme.g2})`,
        color: '#fff',
      }}
    >
      <CategoryChip funding={funding} label={categoryOf(funding)} onDark />
      <div>
        <h3
          style={{
            margin: '0 0 10px',
            font: `800 clamp(24px, 7.4vw, 30px)/1.08 ${DFONT}`,
            letterSpacing: '-0.03em',
            color: '#fff',
            overflowWrap: 'break-word',
            hyphens: 'auto',
          }}
        >
          {keepDash(funding.title)}
        </h3>
        <div style={{ font: `600 14px/1.4 ${FONT}`, opacity: 0.8, marginBottom: 12 }}>{funding.organization}</div>
        <p className="line-clamp-6" style={{ margin: '0 0 18px', font: `400 15px/1.55 ${FONT}`, opacity: 0.92 }}>
          {funding.description}
        </p>
        {funding.amount && (
          <div
            style={{
              display: 'inline-block',
              maxWidth: '100%',
              font: `700 14px/1.35 ${FONT}`,
              color: scheme.ink,
              background: '#fff',
              padding: '9px 15px',
              borderRadius: 99,
              marginBottom: 16,
            }}
          >
            {funding.amount}
          </div>
        )}
        <button
          type="button"
          onClick={onOpen}
          aria-haspopup="dialog"
          style={{
            width: '100%',
            border: 0,
            textAlign: 'center',
            font: `700 16px ${FONT}`,
            color: 'var(--md-ink)',
            background: '#fff',
            padding: 15,
            borderRadius: 99,
            cursor: 'pointer',
          }}
        >
          {tr('Details ansehen')}
        </button>
        <div style={{ textAlign: 'center', font: `600 12.5px ${FONT}`, opacity: 0.7, marginTop: 12 }}>{tr('Weiter wischen')}</div>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Story-Ansicht (Computer): ein Angebot vorne, die nächsten liegen als
 * Stapel dahinter, wie auf der Startseite
 * ------------------------------------------------------------------ */
const DesktopStory = ({
  fundings,
  district,
  paused,
  onOpen,
}: {
  fundings: Funding[];
  district: string;
  paused: boolean;
  onOpen: (index: number) => void;
}) => {
  const [rawIndex, setIndex] = useState(0);
  const n = fundings.length;
  const index = Math.min(rawIndex, n - 1);
  const step = useCallback((delta: number) => setIndex((prev) => (Math.min(prev, n - 1) + delta + n) % n), [n]);
  useEffect(() => setIndex(0), [fundings]);

  useEffect(() => {
    if (paused || n < 2) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target?.closest('input, textarea, select')) return;
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      const forward = (e.key === 'ArrowRight') !== isRtl(getLang());
      step(forward ? 1 : -1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [paused, n, step]);

  const funding = fundings[index];
  const flip = isRtl(getLang()) ? -1 : 1;
  const behind = [fundings[(index + 2) % n], fundings[(index + 1) % n]];
  const poses = [
    `translate(${-30 * flip}px, -26px) rotate(${-5 * flip}deg)`,
    `translate(${34 * flip}px, -14px) rotate(${4 * flip}deg)`,
  ];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 26, padding: '54px 0 8px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 40, width: '100%' }}>
        <IconButton label={tr('Vorheriges Angebot')} onClick={() => step(-1)} size={54}>
          <ChevronLeft size={24} strokeWidth={2.4} aria-hidden="true" className="rtl:-scale-x-100" />
        </IconButton>
        <div style={{ position: 'relative', width: 'min(640px, 100%)' }}>
          {behind.map((f, i) =>
            n > 2 - i ? (
              <div
                key={`${f.id}-${i}`}
                aria-hidden="true"
                style={{
                  position: 'absolute',
                  inset: 0,
                  borderRadius: 28,
                  background: schemeOf(f).cardBg,
                  border: `1px solid ${schemeOf(f).cardBorder}`,
                  transform: poses[i],
                  boxShadow: 'var(--md-shadow-sm)',
                }}
              />
            ) : null,
          )}
          <div key={funding.id} className="md-story-in" style={{ position: 'relative', minHeight: 460 }}>
            <HeroCard funding={funding} district={district} onOpen={() => onOpen(index)} sticker={false} surface />
          </div>
        </div>
        <IconButton label={tr('Nächstes Angebot')} onClick={() => step(1)} size={54}>
          <ChevronRight size={24} strokeWidth={2.4} aria-hidden="true" className="rtl:-scale-x-100" />
        </IconButton>
      </div>
      <div aria-live="polite" style={{ font: `600 14px ${FONT}`, color: 'var(--md-ink-3)' }}>
        {tr('{i} von {n}', { i: index + 1, n })}
      </div>
    </div>
  );
};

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

  // Handy und Computer haben getrennte Ansichten, beide starten in der Übersicht
  const [mobileMode, setMobileMode] = useState<Mode>('overview');
  const [desktopMode, setDesktopMode] = useState<Mode>('overview');

  // Eine Detailansicht für alles: Blatt auf dem Handy, Seitenblatt am Computer
  const [detail, setDetail] = useState<DetailState | null>(null);
  const openDetail = (list: Funding[], funding: Funding) =>
    setDetail({ list, index: Math.max(0, list.findIndex((f) => f.id === funding.id)) });
  const closeDetail = useCallback(() => setDetail(null), []);
  const setDetailIndex = useCallback((index: number) => setDetail((d) => (d ? { ...d, index } : d)), []);

  const [expanded, setExpanded] = useState<Set<string>>(() => new Set());
  const expand = (key: string) => setExpanded((prev) => new Set(prev).add(key));

  // Top-Treffer oben, darunter je angeklickter Antwort eine eigene Gruppe.
  // Jedes Angebot erscheint genau einmal. Die Anordnung teilt sich die Seite
  // mit der Zwischenrückmeldung im Fragebogen.
  const { top, groups, ordered } = useMemo(() => arrangeResults(fundings, answers), [fundings, answers]);
  const lead = top.length ? top : ordered.slice(0, 1);
  const [hero, ...ranked] = lead;

  const navItems: NavItem[] = [
    { id: 'grp-top', label: tr('Top-Treffer'), count: lead.length },
    ...groups.map((g, i) => ({ id: `grp-${i}`, label: navLabel(g), count: g.fundings.length })),
  ];

  // Gezählt wird, was tatsächlich angezeigt wird
  const count = useCountUp(ordered.length);

  if (!ordered.length) {
    return (
      <div style={{ padding: '12px 0 40px' }}>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
          <DistrictSelect value={district} onChange={setDistrict} />
          <AnswerChips answers={answers} />
        </div>
        <p
          style={{
            margin: '56px auto 0',
            maxWidth: 520,
            textAlign: 'center',
            font: `800 24px/1.25 ${DFONT}`,
            letterSpacing: '-0.02em',
            color: 'var(--md-ink)',
          }}
        >
          {tr('Für deine Angaben haben wir noch keine passenden Angebote gefunden.')}
        </p>
      </div>
    );
  }

  return (
    <>
      {/* ============================= HANDY ============================= */}
      <div className="lg:hidden print:hidden">
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, paddingTop: 4 }}>
          <div style={{ minWidth: 0 }}>
            <PageTitle count={count} total={ordered.length} compact />
            {district && (
              <p style={{ margin: '8px 0 0', font: `500 14px ${FONT}`, color: 'var(--md-ink-3)' }}>
                {tr('berlinweit und in {district}', { district })}
              </p>
            )}
          </div>
          <div style={{ display: 'flex', gap: 8, flex: 'none' }}>
            <PrintButton compact />
            <IconButton
              label={mobileMode === 'overview' ? tr('Zur Story-Ansicht') : tr('Zur Übersicht')}
              onClick={() => setMobileMode(mobileMode === 'overview' ? 'story' : 'overview')}
            >
              {mobileMode === 'overview' ? (
                <GalleryVerticalEnd size={18} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <LayoutGrid size={18} strokeWidth={2.2} aria-hidden="true" />
              )}
            </IconButton>
          </div>
        </div>

        {mobileMode === 'overview' ? (
          <div style={{ marginTop: 14 }}>
            <StickyFilterBar answers={answers} district={district} onDistrictChange={setDistrict} />

            <div style={{ marginTop: 34 }}>
              <HeroCard funding={hero} district={district} onOpen={() => openDetail(lead, hero)} compact />
            </div>

            {ranked.length > 0 && (
              <>
                <h2 style={{ margin: '30px 0 12px', font: `800 19px/1.2 ${DFONT}`, letterSpacing: '-0.02em', color: 'var(--md-ink)' }}>
                  {tr('Weitere Top-Treffer')}
                </h2>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {ranked.map((funding, i) => (
                    <RankRow key={funding.id} funding={funding} rank={i + 2} district={district} onOpen={() => openDetail(lead, funding)} />
                  ))}
                </div>
              </>
            )}

            {groups.map((group) => {
              const visible = expanded.has(group.key) ? group.fundings : group.fundings.slice(0, VISIBLE_PER_ROW);
              const hidden = group.fundings.length - visible.length;
              return (
                <section key={group.key} style={{ marginTop: 34 }}>
                  <ReasonHeading group={group} compact />
                  <div
                    className="snap-x snap-mandatory [&::-webkit-scrollbar]:hidden"
                    style={{
                      display: 'flex',
                      gap: 12,
                      overflowX: 'auto',
                      margin: '0 -16px',
                      padding: '4px 16px 14px',
                      scrollPaddingInline: 16,
                      scrollbarWidth: 'none',
                    }}
                  >
                    {visible.map((funding) => (
                      <RailCard key={funding.id} funding={funding} district={district} onOpen={() => openDetail(group.fundings, funding)} />
                    ))}
                    {hidden > 0 && (
                      <button type="button" className="md-more-card snap-start" onClick={() => expand(group.key)}>
                        <span style={{ font: `800 22px/1 ${DFONT}`, color: 'var(--md-ink)' }}>+{hidden}</span>
                        <span>{tr('weitere')}</span>
                      </button>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div
            className="snap-y snap-mandatory [&::-webkit-scrollbar]:hidden"
            style={{
              marginTop: 16,
              height: 'calc(100dvh - 200px)',
              overflowY: 'auto',
              borderRadius: 24,
              overflowX: 'hidden',
              scrollbarWidth: 'none',
            }}
          >
            {ordered.map((funding) => (
              <StoryCard key={funding.id} funding={funding} onOpen={() => openDetail(ordered, funding)} />
            ))}
          </div>
        )}
      </div>

      {/* =========================== COMPUTER =========================== */}
      <div className="hidden lg:block print:hidden">
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 24, flexWrap: 'wrap', paddingTop: 8 }}>
          <div style={{ minWidth: 0 }}>
            <PageTitle count={count} total={ordered.length} />
            {district && (
              <p style={{ margin: '10px 0 0', font: `500 16px ${FONT}`, color: 'var(--md-ink-3)' }}>
                {tr('berlinweit und in {district}', { district })}
              </p>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, paddingBottom: 6 }}>
            <DistrictSelect value={district} onChange={setDistrict} />
            <PrintButton />
            <ModeSwitch mode={desktopMode} onChange={setDesktopMode} />
          </div>
        </div>

        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 20 }}>
          <span style={{ font: `600 14px ${FONT}`, color: 'var(--md-ink-3)', marginInlineEnd: 4 }}>{tr('Deine Angaben')}</span>
          <AnswerChips answers={answers} />
        </div>

        {desktopMode === 'overview' ? (
          <>
            <section
              id="grp-top"
              aria-label={tr('Top-Treffer')}
              style={{
                marginTop: 46,
                scrollMarginTop: SECTION_OFFSET + 20,
                display: 'grid',
                gridTemplateColumns: ranked.length ? 'minmax(0, 1.38fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
                gap: 28,
                alignItems: 'stretch',
              }}
            >
              <HeroCard funding={hero} district={district} onOpen={() => openDetail(lead, hero)} />
              {ranked.length > 0 && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <h2 style={{ margin: '2px 0 2px', font: `800 20px/1.2 ${DFONT}`, letterSpacing: '-0.02em', color: 'var(--md-ink)' }}>
                    {tr('Weitere Top-Treffer')}
                  </h2>
                  {ranked.map((funding, i) => (
                    <RankRow key={funding.id} funding={funding} rank={i + 2} district={district} onOpen={() => openDetail(lead, funding)} />
                  ))}
                </div>
              )}
            </section>

            {groups.length > 0 && <GroupNav items={navItems} />}

            {groups.map((group, gi) => {
              const visible = expanded.has(group.key) ? group.fundings : group.fundings.slice(0, VISIBLE_PER_ROW);
              const hidden = group.fundings.length - visible.length;
              return (
                <section
                  key={group.key}
                  id={`grp-${gi}`}
                  aria-labelledby={`grp-${gi}-h`}
                  style={{ marginTop: gi === 0 ? 34 : 60, scrollMarginTop: SECTION_OFFSET }}
                >
                  <ReasonHeading group={group} id={`grp-${gi}-h`} />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 18 }}>
                    {visible.map((funding) => (
                      <OfferTile key={funding.id} funding={funding} district={district} onOpen={() => openDetail(group.fundings, funding)} />
                    ))}
                  </div>
                  {hidden > 0 && (
                    <button type="button" className="md-more" onClick={() => expand(group.key)}>
                      {tr('Alle {n} anzeigen', { n: group.fundings.length })}
                    </button>
                  )}
                </section>
              );
            })}
          </>
        ) : (
          <DesktopStory fundings={ordered} district={district} paused={!!detail} onOpen={(i) => setDetail({ list: ordered, index: i })} />
        )}
      </div>

      {/* Druckfassung: auf dem Bildschirm unsichtbar */}
      <PrintResults ordered={ordered} groups={groups} answers={answers} district={district} reasonTitle={reasonTitle} />

      <DetailSheet state={detail} onIndex={setDetailIndex} onClose={closeDetail} />
    </>
  );
};

export default ResultsScreen;
