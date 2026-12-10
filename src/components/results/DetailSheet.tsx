import { useEffect, useId, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Globe } from 'lucide-react';
import type { Funding } from '@/hooks/useFundingResults';
import { CategoryChip, CloseButton, IconButton, OfferDetailBody, WebsiteButton } from './DetailParts';
import { categoryOf, keepDash, schemeOf } from './resultsTheme';
import { hostOf } from '@/data/unterlagen';
import { getLang, isRtl, tr } from '@/i18n/LanguageContext';

const FONT = 'var(--md-font)';
const DFONT = 'var(--md-font-display)';

export interface DetailState {
  /** Liste, aus der das Angebot geöffnet wurde, zum Blättern */
  list: Funding[];
  index: number;
}

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * Detailansicht eines Angebots. Auf dem Handy ein Blatt, das von unten
 * hochfährt, am Computer ein Seitenblatt am Rand. Der Inhalt steht in einer
 * Spalte, Kopf und Website-Knopf bleiben beim Scrollen stehen. Mit den
 * Pfeilen blättert man durch die Liste, aus der man das Angebot geöffnet hat.
 */
const DetailSheet = ({
  state,
  onIndex,
  onClose,
}: {
  state: DetailState | null;
  onIndex: (index: number) => void;
  onClose: () => void;
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [scrolled, setScrolled] = useState(false);
  const open = !!state;
  const funding = state ? state.list[state.index] : null;
  const count = state?.list.length ?? 0;

  // Öffnen: Hintergrund festhalten, Fokus ins Blatt, beim Schließen zurück
  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    panelRef.current?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previous;
      opener?.focus?.({ preventScroll: true });
    };
  }, [open]);

  // Beim Blättern oben anfangen
  useEffect(() => {
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    setScrolled(false);
  }, [funding?.id]);

  // Tastatur: Escape schließt, Pfeile blättern, Tab bleibt im Blatt
  useEffect(() => {
    if (!state) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
        return;
      }
      const target = e.target as HTMLElement | null;
      const typing = target?.closest('input:not([type="checkbox"]), textarea, select');
      if (!typing && count > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        const forward = (e.key === 'ArrowRight') !== isRtl(getLang());
        e.preventDefault();
        onIndex((state.index + (forward ? 1 : -1) + count) % count);
        return;
      }
      if (e.key === 'Tab' && panelRef.current) {
        const items = [...panelRef.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => el.offsetParent !== null);
        if (!items.length) return;
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panelRef.current)) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [state, count, onClose, onIndex]);

  if (!state || !funding) return null;
  const scheme = schemeOf(funding);
  const step = (delta: number) => onIndex((state.index + delta + count) % count);

  return (
    <div className="md-dialog print:hidden">
      <div className="md-dialog-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        ref={panelRef}
        className="md-dialog-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <div className="md-dialog-handle" aria-hidden="true" />

        <div className={`md-dialog-head${scrolled ? ' is-scrolled' : ''}`}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <CategoryChip funding={funding} label={categoryOf(funding)} />
            <div style={{ flex: 1 }} />
            {count > 1 && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <IconButton label={tr('Vorheriges Angebot')} onClick={() => step(-1)} size={36}>
                  <ChevronLeft size={19} strokeWidth={2.4} aria-hidden="true" className="rtl:-scale-x-100" />
                </IconButton>
                <span
                  style={{ font: `600 13.5px ${FONT}`, color: 'var(--md-ink-3)', minWidth: 64, textAlign: 'center', whiteSpace: 'nowrap' }}
                >
                  {tr('{i} von {n}', { i: state.index + 1, n: count })}
                </span>
                <IconButton label={tr('Nächstes Angebot')} onClick={() => step(1)} size={36}>
                  <ChevronRight size={19} strokeWidth={2.4} aria-hidden="true" className="rtl:-scale-x-100" />
                </IconButton>
              </div>
            )}
            <CloseButton onClick={onClose} />
          </div>
          <h2
            id={titleId}
            style={{
              margin: '16px 0 0',
              font: `800 clamp(25px, 2.3vw, 31px)/1.1 ${DFONT}`,
              letterSpacing: '-0.025em',
              color: scheme.ink,
            }}
          >
            {keepDash(funding.title)}
          </h2>
          <div style={{ marginTop: 6, font: `500 15px/1.4 ${FONT}`, color: 'var(--md-ink-3)' }}>{funding.organization}</div>
        </div>

        <div ref={bodyRef} className="md-dialog-body" onScroll={(e) => setScrolled(e.currentTarget.scrollTop > 4)}>
          <OfferDetailBody funding={funding} />
        </div>

        {funding.url && (
          <div className="md-dialog-foot">
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                minWidth: 0,
                font: `500 13.5px ${FONT}`,
                color: 'var(--md-ink-4)',
              }}
            >
              <Globe size={15} aria-hidden="true" style={{ flex: 'none' }} />
              <span dir="ltr" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {hostOf(funding.url)}
              </span>
            </span>
            <WebsiteButton funding={funding} />
          </div>
        )}
      </div>
    </div>
  );
};

export default DetailSheet;
