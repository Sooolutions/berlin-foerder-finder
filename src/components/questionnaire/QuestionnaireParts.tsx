import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { tr } from '@/i18n/LanguageContext';
import { SECTIONS, type SectionId } from '@/questionnaire/flow';
import { useCountUp } from '@/components/results/useCountUp';

/**
 * Gemeinsame Bausteine des Fragebogens: Farben und Schrift, Fragezeichen mit
 * Begründung, die Einführung vor der ersten Frage, die Karte zum Fortsetzen
 * eines unterbrochenen Durchlaufs und die Rückmeldung nach jedem Abschnitt.
 */
export const FONT = 'var(--md-font)';
/** Schrift für Überschriften, Gewicht kommt aus dem Designsystem */
export const DFONT = 'var(--md-font-display)';
export const ACCENT = 'var(--md-brand)';
export const KICKER = 'var(--md-kicker)';

/** Jeder Abschnitt hat seine eigene Farbe, sie zieht sich durch Karte, Auswahl und Fortschritt */
export const SECTION_COLORS: Record<string, string> = {
  anliegen: '#6d4ce6',
  person: '#2f5bea',
  zuhause: '#0e8a8f',
  geld: '#b07600',
  gesundheit: '#138a5b',
};

/** Farbe für akute Not: Zugang „Ich brauche heute Hilfe“ und schnelles Verlassen */
export const NOTFALL = '#b42318';
export const sectionColor = (id?: string | null) => (id && SECTION_COLORS[id]) || '#2f5bea';

/** Akzent der Seite, auf der man gerade ist, gesetzt über --q-accent */
export const QA = 'var(--q-accent, var(--md-brand))';
export const QTINT = 'color-mix(in srgb, var(--q-accent, var(--md-brand)) 10%, var(--md-surface))';

export const iconButton = (size = 38): React.CSSProperties => ({
  width: size,
  height: size,
  border: 0,
  borderRadius: 11,
  background: 'var(--md-chip)',
  color: 'var(--md-ink)',
  cursor: 'pointer',
  flex: 'none',
});

/* ------------------------------------------------------------------ *
 * Fragezeichen mit kurzer Begründung (Hover am Laptop, Tippen am Handy)
 * ------------------------------------------------------------------ */
export const InfoButton = ({ text, resetKey, size = 38 }: { text: string; resetKey: string; size?: number }) => {
  const [pinned, setPinned] = useState(false);
  const [hover, setHover] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const open = pinned || hover;

  useEffect(() => {
    setPinned(false);
    setHover(false);
  }, [resetKey]);

  useEffect(() => {
    if (!pinned) return;
    const close = (e: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setPinned(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('touchstart', close);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('touchstart', close);
    };
  }, [pinned]);

  return (
    <div
      ref={ref}
      style={{ position: 'relative', flex: 'none' }}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <button
        type="button"
        aria-label={tr("Warum fragen wir das?")}
        aria-expanded={open}
        onClick={() => setPinned((p) => !p)}
        style={{
          ...iconButton(size),
          background: open ? 'var(--md-brand-tint)' : 'var(--md-chip)',
          color: open ? ACCENT : 'var(--md-ink)',
          font: `700 17px ${FONT}`,
        }}
      >
        ?
      </button>
      {open && (
        <div
          role="tooltip"
          style={{
            position: 'absolute',
            top: size + 8,
            right: 0,
            zIndex: 20,
            width: 'min(270px, 78vw)',
            padding: '12px 14px',
            borderRadius: 12,
            background: '#fff',
            border: '1px solid var(--md-line-strong)',
            boxShadow: '0 10px 28px rgba(17,17,17,.12)',
            textAlign: 'start',
          }}
        >
          <div style={{ font: `700 12px ${FONT}`, letterSpacing: '.05em', textTransform: 'uppercase', color: KICKER, marginBottom: 5 }}>
            {tr("Warum fragen wir das?")}
          </div>
          <div style={{ font: `400 13.5px/1.5 ${FONT}`, color: 'var(--md-ink-2)' }}>{text}</div>
        </div>
      )}
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Schnell verlassen, bei Gewalt im Fragebogen und auf der Ergebnisseite
 * ------------------------------------------------------------------ */
/**
 * Ersetzt die Seite durch eine neutrale Suchseite, ohne dass „Zurück“ hierher
 * führt, und löscht die Antworten in diesem Browserfenster.
 */
export const quickExitNow = () => {
  try {
    sessionStorage.clear();
  } catch {
    // ohne Speicher gibt es nichts zu löschen
  }
  window.location.replace('https://www.google.de/');
};

export const QuickExit = ({ compact = false }: { compact?: boolean }) => (
  <button
    type="button"
    onClick={quickExitNow}
    className="md-press"
    title={tr('Verlässt die Seite sofort und löscht deine Antworten')}
    style={{
      border: 0,
      background: NOTFALL,
      color: '#fff',
      font: `700 ${compact ? 13 : 14}px ${FONT}`,
      padding: compact ? '7px 13px' : '9px 16px',
      borderRadius: 99,
      cursor: 'pointer',
      whiteSpace: 'nowrap',
      flex: 'none',
    }}
  >
    {tr('Schnell verlassen')}
  </button>
);

/* ------------------------------------------------------------------ *
 * Einstieg vor der ersten Frage
 * ------------------------------------------------------------------ */
export const IntroOverlay = ({ onStart, inline = false }: { onStart: () => void; inline?: boolean }) => {
  const points = [tr('Rund eine Minute'), tr('Keine Anmeldung, keine Namen, keine Kontaktdaten')];
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="intro-title"
      style={{
        // Im Feed steht die Einführung als Block oben, in der Karte lag sie darüber
        position: inline ? 'relative' : 'absolute',
        inset: inline ? undefined : 0,
        zIndex: 30,
        background: inline ? 'var(--md-surface)' : 'rgba(255,255,255,.96)',
        borderRadius: inline ? 28 : undefined,
        boxShadow: inline ? 'var(--md-shadow-lg)' : undefined,
        border: inline ? '1px solid var(--md-line)' : undefined,
        backdropFilter: inline ? undefined : 'blur(4px)',
        display: 'flex',
        flexDirection: 'column',
        overflowY: 'auto',
        maxWidth: 560,
        margin: '0 auto',
      }}
    >
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center', padding: 'clamp(26px, 4vw, 42px) clamp(22px, 4vw, 42px) 12px' }}>
        <div
          aria-hidden
          style={{ width: 56, height: 56, borderRadius: 18, background: 'var(--md-ink)', color: 'var(--md-sun)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}
        >
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <rect x="4" y="11" width="16" height="10" rx="2.5" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
        </div>
        <div style={{ font: `700 13px ${FONT}`, letterSpacing: '.06em', textTransform: 'uppercase', color: KICKER, marginBottom: 8 }}>
          {tr("Bevor es losgeht")}
        </div>
        <div id="intro-title" style={{ font: `var(--md-display-weight) clamp(30px, 4vw, 40px)/1.05 ${DFONT}`, letterSpacing: '-0.025em', color: 'var(--md-ink)', marginBottom: 12 }}>
          {tr("Wir speichern nichts.")}
        </div>
        <div style={{ font: `400 16.5px/1.5 ${FONT}`, color: 'var(--md-ink-3)', marginBottom: 20 }}>
          {tr("Deine Antworten bleiben nur in diesem Browserfenster und werden gelöscht, sobald du es schließt.")}
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          {points.map((p) => (
            <div key={p} style={{ display: 'flex', alignItems: 'center', gap: 11 }}>
              <span
                style={{
                  width: 22,
                  height: 22,
                  flex: 'none',
                  borderRadius: '50%',
                  background: 'var(--md-brand-tint)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" style={{ stroke: ACCENT }} strokeWidth={3}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                </svg>
              </span>
              <span style={{ font: `600 14.5px ${FONT}`, color: 'var(--md-ink)' }}>{p}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ padding: '12px clamp(22px, 4vw, 40px) clamp(22px, 4vw, 36px)', flex: 'none' }}>
        <button
          type="button"
          className="md-press md-shine"
          onClick={onStart}
          autoFocus
          style={{
            width: '100%',
            border: 0,
            font: `700 17px ${FONT}`,
            padding: 16,
            borderRadius: 13,
            background: ACCENT,
            color: '#fff',
            cursor: 'pointer',
          }}
        >
          {tr("Los geht's")}
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Fortsetzen eines unterbrochenen Durchlaufs
 * ------------------------------------------------------------------ */
const panelStyle: React.CSSProperties = {
  position: 'relative',
  zIndex: 30,
  background: 'var(--md-surface)',
  borderRadius: 28,
  boxShadow: 'var(--md-shadow-lg)',
  border: '1px solid var(--md-line)',
  display: 'flex',
  flexDirection: 'column',
  maxWidth: 560,
  margin: '0 auto',
};

export const ResumePanel = ({
  section,
  complete,
  onContinue,
  onRestart,
  onResults,
}: {
  /** Abschnitt der ersten offenen Frage */
  section: SectionId | null;
  complete: boolean;
  onContinue: () => void;
  onRestart: () => void;
  onResults: () => void;
}) => {
  const index = complete ? SECTIONS.length : Math.max(0, SECTIONS.findIndex((x) => x.id === section));
  const label = SECTIONS[Math.min(index, SECTIONS.length - 1)]?.label ?? '';
  return (
    <div role="dialog" aria-modal="true" aria-labelledby="resume-title" style={panelStyle}>
      <div style={{ padding: 'clamp(26px, 4vw, 42px) clamp(22px, 4vw, 42px) 8px' }}>
        <div
          aria-hidden
          style={{ width: 56, height: 56, borderRadius: 18, background: 'var(--md-ink)', color: 'var(--md-sun)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 20 }}
        >
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.5L5 21V4a1 1 0 0 1 1-1z" />
          </svg>
        </div>
        <div style={{ font: `700 13px ${FONT}`, letterSpacing: '.06em', textTransform: 'uppercase', color: KICKER, marginBottom: 8 }}>
          {tr('Willkommen zurück')}
        </div>
        <div id="resume-title" style={{ font: `var(--md-display-weight) clamp(28px, 4vw, 38px)/1.08 ${DFONT}`, letterSpacing: '-0.025em', color: 'var(--md-ink)', marginBottom: 12 }}>
          {complete ? tr('Du hast schon alles beantwortet.') : tr('Weitermachen, wo du aufgehört hast?')}
        </div>
        <div style={{ font: `400 16px/1.5 ${FONT}`, color: 'var(--md-ink-3)', marginBottom: 20 }}>
          {tr('Deine bisherigen Antworten sind in diesem Browserfenster noch da. Sie werden gelöscht, sobald du es schließt.')}
        </div>
        {/* Stand nach Abschnitten, jeder in seiner Farbe */}
        <div aria-hidden style={{ display: 'flex', gap: 5, marginBottom: 9 }}>
          {SECTIONS.map((sec, i) => (
            <div key={sec.id} style={{ flex: 1, height: 6, borderRadius: 99, background: 'var(--md-line-strong)', overflow: 'hidden' }}>
              <div
                style={{
                  height: '100%',
                  borderRadius: 99,
                  background: sectionColor(sec.id),
                  transformOrigin: 'var(--md-origin, left)',
                  transform: `scaleX(${i < index ? 1 : i === index ? 0.5 : 0})`,
                }}
              />
            </div>
          ))}
        </div>
        <div style={{ font: `600 14px ${FONT}`, color: 'var(--md-ink-2)' }}>
          {complete
            ? tr('Alle Abschnitte beantwortet')
            : tr('Weiter im Abschnitt „{section}“, {n} von {total}', { section: tr(label), n: index + 1, total: SECTIONS.length })}
        </div>
      </div>
      <div style={{ padding: '18px clamp(22px, 4vw, 40px) clamp(18px, 3vw, 28px)', display: 'flex', flexDirection: 'column', gap: 8 }}>
        <button
          type="button"
          className="md-press md-shine"
          onClick={complete ? onResults : onContinue}
          autoFocus
          style={{ width: '100%', border: 0, font: `700 17px ${FONT}`, padding: 16, borderRadius: 13, background: ACCENT, color: '#fff', cursor: 'pointer' }}
        >
          {complete ? tr('Ergebnisse ansehen') : tr('Weitermachen')}
        </button>
        {complete && (
          <button
            type="button"
            className="md-press"
            onClick={onContinue}
            style={{ width: '100%', border: '1px solid var(--md-line-strong)', background: 'var(--md-surface)', font: `700 15.5px ${FONT}`, padding: 14, borderRadius: 13, color: 'var(--md-ink)', cursor: 'pointer' }}
          >
            {tr('Antworten ansehen und ändern')}
          </button>
        )}
        <button
          type="button"
          onClick={onRestart}
          style={{ border: 0, background: 'none', font: `600 15px ${FONT}`, color: 'var(--md-ink-3)', cursor: 'pointer', padding: 10 }}
        >
          {tr('Neu beginnen')}
        </button>
      </div>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Rückmeldung nach jedem Abschnitt, oben auf der ersten Karte des nächsten
 * ------------------------------------------------------------------ */
export const SectionFeedback = ({
  section,
  total,
  extra,
}: {
  /** Abschnitt, der gerade abgeschlossen wurde */
  section: SectionId;
  /** Zahl der Angebote, die die Ergebnisseite jetzt zeigen würde, null solange die Angebote laden */
  total: number | null;
  /** davon vermutlich zusätzliche Leistungen */
  extra: number;
}) => {
  const label = tr(SECTIONS.find((x) => x.id === section)?.label ?? '');
  const count = useCountUp(total ?? 0, 45);
  return (
    <motion.div
      initial={{ opacity: 0, y: -8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '11px 14px',
        borderRadius: 16,
        background: 'color-mix(in srgb, var(--md-sun) 26%, var(--md-surface))',
        marginBottom: 18,
      }}
    >
      <span
        aria-hidden
        style={{ width: 30, height: 30, flex: 'none', borderRadius: 99, background: 'var(--md-sun)', color: 'var(--md-ink)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
      >
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2}>
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      </span>
      <div style={{ minWidth: 0 }}>
        <div style={{ font: `700 14px/1.3 ${FONT}`, color: 'var(--md-ink)' }}>
          {tr('Abschnitt „{section}“ geschafft', { section: label })}
        </div>
        {total !== null && total > 0 && (
          <div style={{ font: `400 13.5px/1.4 ${FONT}`, color: 'var(--md-ink-2)', marginTop: 2 }}>
            {total === 1 ? (
              tr('1 Angebot passt bisher zu dir')
            ) : (
              <>
                <span style={count.style}>{count.value}</span>{' '}
                {tr('Angebote passen bisher zu dir')}
              </>
            )}
            {extra > 0 && (
              <>
                {', '}
                {extra === 1
                  ? tr('darunter eine Leistung, die dir vielleicht zusätzlich zusteht')
                  : tr('darunter {n} Leistungen, die dir vielleicht zusätzlich zustehen', { n: extra })}
              </>
            )}
          </div>
        )}
      </div>
    </motion.div>
  );
};

/** Text der Rückmeldung für Screenreader, ohne Hochzählen */
export const sectionFeedbackText = (section: SectionId, total: number | null, extra: number): string => {
  const label = tr(SECTIONS.find((x) => x.id === section)?.label ?? '');
  const parts = [tr('Abschnitt „{section}“ geschafft', { section: label })];
  if (total !== null && total > 0) {
    parts.push(total === 1 ? tr('1 Angebot passt bisher zu dir') : `${total} ${tr('Angebote passen bisher zu dir')}`);
  }
  if (extra > 0) {
    parts.push(extra === 1
      ? tr('darunter eine Leistung, die dir vielleicht zusätzlich zusteht')
      : tr('darunter {n} Leistungen, die dir vielleicht zusätzlich zustehen', { n: extra }));
  }
  return parts.join('. ') + '.';
};
