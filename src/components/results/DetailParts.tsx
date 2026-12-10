import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, Check, Mail, Phone, X } from 'lucide-react';
import type { Funding } from '@/hooks/useFundingResults';
import { districtFull, schemeOf, type Scheme } from './resultsTheme';
import { getLang, tr } from '@/i18n/LanguageContext';
import { formatStand, formulareOf, hostOf, nachweiseOf, readUnterlagen, type Unterlagen } from '@/data/unterlagen';

const FONT = 'var(--md-font)';
const DFONT = 'var(--md-font-display)';

const stop = (e: React.MouseEvent) => e.stopPropagation();

/* ------------------------------------------------------------------ *
 * Abgehakte Nachweise: bleiben nur in diesem Browserfenster gespeichert
 * (sessionStorage, wie die Antworten aus dem Fragebogen)
 * ------------------------------------------------------------------ */
const CHECK_KEY = 'unterlagenAbgehakt';

const readAllChecks = (): Record<string, string[]> => {
  try {
    const parsed = JSON.parse(sessionStorage.getItem(CHECK_KEY) ?? '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

const useChecklist = (fundingId: string) => {
  const [checked, setChecked] = useState<string[]>(() => readAllChecks()[fundingId] ?? []);
  useEffect(() => setChecked(readAllChecks()[fundingId] ?? []), [fundingId]);

  const toggle = useCallback(
    (name: string) => {
      setChecked((prev) => {
        const next = prev.includes(name) ? prev.filter((n) => n !== name) : [...prev, name];
        try {
          const all = readAllChecks();
          if (next.length) all[fundingId] = next;
          else delete all[fundingId];
          sessionStorage.setItem(CHECK_KEY, JSON.stringify(all));
        } catch {
          /* Speicher nicht verfügbar, die Haken gelten dann bis zum Schließen */
        }
        return next;
      });
    },
    [fundingId],
  );

  return { checked, toggle };
};

/* ------------------------------------------------------------------ *
 * Kleine Bausteine
 * ------------------------------------------------------------------ */

/** Thema eines Angebots: Punkt in der Kategoriefarbe, Name in deren dunklem Ton */
export const CategoryChip = ({
  funding,
  label,
  onDark = false,
  small = false,
}: {
  funding: Funding;
  label: string;
  onDark?: boolean;
  small?: boolean;
}) => {
  const scheme = schemeOf(funding);
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 7,
        alignSelf: 'flex-start',
        maxWidth: '100%',
        font: `600 ${small ? 12.5 : 13.5}px/1.2 ${FONT}`,
        padding: small ? '5px 0' : '6px 0',
        paddingInlineStart: small ? 9 : 11,
        paddingInlineEnd: small ? 11 : 13,
        borderRadius: 99,
        background: onDark ? 'rgba(255,255,255,.22)' : scheme.chipBg,
        color: onDark ? '#fff' : scheme.ink,
        whiteSpace: 'nowrap',
      }}
    >
      <span
        aria-hidden="true"
        style={{ flex: 'none', width: 7, height: 7, borderRadius: 99, background: onDark ? '#fff' : scheme.accent }}
      />
      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </span>
  );
};

/** Runder Knopf mit Symbol, etwa Schließen oder Blättern */
export const IconButton = ({
  label,
  onClick,
  children,
  onDark = false,
  size = 40,
  disabled = false,
}: {
  label: string;
  onClick: (e: React.MouseEvent) => void;
  children: React.ReactNode;
  onDark?: boolean;
  size?: number;
  disabled?: boolean;
}) => (
  <button
    type="button"
    aria-label={label}
    title={label}
    onClick={onClick}
    disabled={disabled}
    className="md-icon-btn"
    style={{
      width: size,
      height: size,
      flex: 'none',
      border: 0,
      borderRadius: 99,
      background: onDark ? 'rgba(255,255,255,.24)' : 'var(--md-chip)',
      color: onDark ? '#fff' : 'var(--md-ink-2)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      cursor: disabled ? 'default' : 'pointer',
      opacity: disabled ? 0.4 : 1,
    }}
  >
    {children}
  </button>
);

export const CloseButton = ({ onClick, onDark = false }: { onClick: (e: React.MouseEvent) => void; onDark?: boolean }) => (
  <IconButton label={tr('Schließen')} onClick={onClick} onDark={onDark}>
    <X size={19} strokeWidth={2.4} aria-hidden="true" />
  </IconButton>
);

/**
 * Hauptaktion wie auf der Startseite: dunkle Pille mit gelbem Kreis.
 * Als Link zur Website des Angebots oder als bloße Anzeige auf Karten,
 * deren ganze Fläche schon klickbar ist.
 */
export const CtaPill = ({
  label,
  href,
  icon = 'right',
  block = false,
  ariaLabel,
}: {
  label: string;
  href?: string;
  icon?: 'right' | 'out';
  block?: boolean;
  ariaLabel?: string;
}) => {
  const inner = (
    <>
      <span style={{ flex: block ? 1 : 'none', textAlign: block ? 'center' : undefined }}>{label}</span>
      <span
        aria-hidden="true"
        className={`md-cta-dot${icon === 'right' ? ' is-turn' : ''}`}
        style={{
          flex: 'none',
          width: 38,
          height: 38,
          borderRadius: 99,
          background: 'var(--md-sun)',
          color: 'var(--md-ink)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {icon === 'out' ? (
          <ArrowUpRight size={19} strokeWidth={2.6} className="rtl:-scale-x-100" />
        ) : (
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.6} strokeLinecap="round" strokeLinejoin="round" className="rtl:-scale-x-100">
            <path d="M5 12h14M13 6l6 6-6 6" />
          </svg>
        )}
      </span>
    </>
  );
  const style: React.CSSProperties = {
    display: block ? 'flex' : 'inline-flex',
    width: block ? '100%' : undefined,
    alignItems: 'center',
    gap: 14,
    padding: 6,
    paddingInlineStart: 22,
    borderRadius: 99,
    background: 'var(--md-ink)',
    color: '#fff',
    font: `600 16px/1.2 ${FONT}`,
    textDecoration: 'none',
    whiteSpace: 'nowrap',
  };
  return href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" onClick={stop} aria-label={ariaLabel} className="md-cta" style={style}>
      {inner}
    </a>
  ) : (
    <span aria-hidden="true" className="md-cta" style={style}>
      {inner}
    </span>
  );
};

/** Link zur Website des Angebots */
export const WebsiteButton = ({ funding, block = false }: { funding: Funding; block?: boolean }) =>
  funding.url ? (
    <CtaPill
      label={tr('Zur Website')}
      href={funding.url}
      icon="out"
      block={block}
      ariaLabel={`${tr('Zur Website')}: ${hostOf(funding.url)}`}
    />
  ) : null;

/* ------------------------------------------------------------------ *
 * Unterlagen: Formulare als Links, Nachweise als Liste zum Abhaken
 * ------------------------------------------------------------------ */

/**
 * Formulare und Online-Anträge führen direkt zum Ziel. Nachweise lassen sich
 * abhaken, etwa im Beratungsgespräch. Namen gängiger Nachweise stehen im
 * Wörterbuch und erscheinen übersetzt, Formularnamen bleiben deutsch, weil das
 * Formular selbst deutsch ist.
 */
export const UnterlagenBlock = ({ unterlagen: u, scheme, fundingId }: { unterlagen: Unterlagen; scheme: Scheme; fundingId: string }) => {
  const formulare = formulareOf(u);
  const nachweise = nachweiseOf(u);
  const { checked, toggle } = useChecklist(fundingId);
  const done = nachweise.filter((n) => checked.includes(n.name)).length;
  const small: React.CSSProperties = { font: `400 13px/1.5 ${FONT}`, color: 'var(--md-ink-4)' };

  return (
    <div style={{ ['--md-check' as string]: scheme.accent }}>
      {!u.noetig && (
        <p style={{ margin: 0, font: `400 15.5px/1.6 ${FONT}`, color: 'var(--md-ink-2)' }}>
          <span style={{ fontWeight: 600, color: 'var(--md-ink)' }}>{tr('Keine Unterlagen nötig.')}</span>
          {u.hinweis && (
            <>
              {' '}
              <bdi>{u.hinweis}</bdi>
            </>
          )}
        </p>
      )}

      {formulare.length > 0 && (
        <ul style={{ listStyle: 'none', margin: u.noetig ? 0 : '14px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {formulare.map((f, i) => (
            <li key={`${i}|${f.url}`}>
              <a
                href={f.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={stop}
                className="md-form-link"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 14,
                  padding: '12px 14px',
                  paddingInlineStart: 16,
                  background: '#fff',
                  border: `1px solid ${scheme.cardBorder}`,
                  borderRadius: 14,
                  textDecoration: 'none',
                }}
              >
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', font: `600 15px/1.35 ${FONT}`, color: 'var(--md-ink)' }}>
                    <bdi>{tr(f.name)}</bdi>
                  </span>
                  {f.hinweis && (
                    <span style={{ display: 'block', ...small, marginTop: 2 }}>
                      <bdi>{f.hinweis}</bdi>
                    </span>
                  )}
                </span>
                <span
                  style={{
                    flex: 'none',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    font: `700 13.5px ${FONT}`,
                    color: scheme.ink,
                    background: scheme.chipBg,
                    padding: '7px 11px',
                    borderRadius: 99,
                    whiteSpace: 'nowrap',
                  }}
                >
                  {f.art === 'online' ? tr('Online erledigen') : tr('Formular öffnen')}
                  <ArrowUpRight size={15} strokeWidth={2.6} aria-hidden="true" className="rtl:-scale-x-100" />
                </span>
              </a>
            </li>
          ))}
        </ul>
      )}

      {nachweise.length > 0 && (
        <>
          <div
            style={{
              display: 'flex',
              alignItems: 'baseline',
              justifyContent: 'space-between',
              gap: 12,
              margin: formulare.length > 0 || !u.noetig ? '20px 0 4px' : '0 0 4px',
            }}
          >
            <span style={{ font: `600 14.5px/1.4 ${FONT}`, color: 'var(--md-ink-2)' }}>
              {u.noetig ? tr('Das brauchst du dazu') : tr('Hilfreich zum Termin')}
            </span>
            <span aria-live="polite" style={{ ...small, whiteSpace: 'nowrap' }}>
              {tr('{n} von {total} abgehakt', { n: done, total: nachweise.length })}
            </span>
          </div>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
            {nachweise.map((n, i) => {
              const isChecked = checked.includes(n.name);
              return (
                <li key={`${i}|${n.name}`}>
                  <label className="md-check">
                    <input type="checkbox" checked={isChecked} onChange={() => toggle(n.name)} />
                    <span className="md-check-box" aria-hidden="true">
                      <Check size={14} strokeWidth={3.4} />
                    </span>
                    <span className="md-check-text" style={{ minWidth: 0, font: `400 15.5px/1.45 ${FONT}` }}>
                      <bdi>{tr(n.name)}</bdi>
                      {n.url && (
                        <>
                          {' '}
                          <a
                            href={n.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={stop}
                            style={{ color: 'var(--md-brand-ink)', fontWeight: 600, textDecoration: 'underline', textUnderlineOffset: 3 }}
                          >
                            {tr('Formular öffnen')}
                          </a>
                        </>
                      )}
                      {n.hinweis && (
                        <span style={{ display: 'block', ...small, marginTop: 1 }}>
                          <bdi>{n.hinweis}</bdi>
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {u.noetig && u.hinweis && (
        <p style={{ ...small, color: 'var(--md-ink-3)', margin: '10px 0 0' }}>
          <bdi>{u.hinweis}</bdi>
        </p>
      )}

      <p style={{ ...small, margin: '14px 0 0', display: 'flex', flexWrap: 'wrap', columnGap: 14 }}>
        {u.noetig && <span style={{ flexBasis: '100%' }}>{tr('Im Einzelfall kann die Stelle weitere Nachweise verlangen.')}</span>}
        {u.stand && <span>{tr('Stand {datum}', { datum: formatStand(u.stand, getLang()) })}</span>}
        {u.quelle && (
          <a
            href={u.quelle}
            target="_blank"
            rel="noopener noreferrer"
            onClick={stop}
            style={{ color: 'inherit', textDecoration: 'underline', textUnderlineOffset: 2 }}
          >
            {tr('Quelle')}: {hostOf(u.quelle)}
          </a>
        )}
      </p>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Inhalt der Detailansicht, gleich auf Handy und Computer
 * ------------------------------------------------------------------ */

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ marginTop: 30 }}>
    <h3
      style={{
        margin: '0 0 12px',
        font: `800 19px/1.25 ${DFONT}`,
        letterSpacing: '-0.015em',
        color: 'var(--md-ink)',
      }}
    >
      {title}
    </h3>
    {children}
  </section>
);

/**
 * Reihenfolge folgt dem, was man tut: was es gibt, worum es geht, wie man es
 * beantragt, was man mitbringt, wen man fragt. Eine Spalte, damit lange
 * Checklisten einfach weiterlaufen.
 */
export const OfferDetailBody = ({ funding }: { funding: Funding }) => {
  const scheme = schemeOf(funding);
  const unterlagen = readUnterlagen(funding.unterlagen);
  const facts = [
    funding.application_deadline ? { label: tr('Antragsfrist'), value: funding.application_deadline } : null,
    { label: tr('Wo'), value: districtFull(funding) },
  ].filter((x): x is { label: string; value: string } => !!x);
  const label: React.CSSProperties = { font: `500 13px/1.3 ${FONT}`, color: 'var(--md-ink-3)', marginBottom: 4 };

  return (
    <div>
      {/* Eckdaten wie auf einem Bescheid: Betrag groß, darunter Frist und Ort */}
      <div style={{ background: scheme.cardBg, border: `1px solid ${scheme.cardBorder}`, borderRadius: 18, overflow: 'hidden' }}>
        {funding.amount && (
          <div style={{ padding: '15px 20px 16px' }}>
            <div style={label}>{tr('Förderhöhe')}</div>
            <div style={{ font: `800 20px/1.25 ${DFONT}`, letterSpacing: '-0.01em', color: scheme.ink }}>{funding.amount}</div>
          </div>
        )}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: facts.length > 1 ? 'minmax(0, 1fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
            borderTop: funding.amount ? `1px solid ${scheme.cardBorder}` : 0,
          }}
        >
          {facts.map((f, i) => (
            <div
              key={f.label}
              style={{ padding: '12px 20px 13px', borderInlineStart: i > 0 ? `1px solid ${scheme.cardBorder}` : 0 }}
            >
              <div style={label}>{f.label}</div>
              <div style={{ font: `500 15px/1.45 ${FONT}`, color: 'var(--md-ink)' }}>{f.value}</div>
            </div>
          ))}
        </div>
      </div>

      <p style={{ margin: '24px 0 0', font: `400 16.5px/1.65 ${FONT}`, color: 'var(--md-ink-2)' }}>{funding.description}</p>

      {funding.application_process && (
        <Section title={tr('So beantragst du es')}>
          <p style={{ margin: 0, font: `400 15.5px/1.6 ${FONT}`, color: 'var(--md-ink-2)' }}>{funding.application_process}</p>
        </Section>
      )}

      {unterlagen && (
        <Section title={tr('Unterlagen')}>
          <UnterlagenBlock unterlagen={unterlagen} scheme={scheme} fundingId={funding.id} />
        </Section>
      )}

      {(funding.contact_email || funding.contact_phone) && (
        <Section title={tr('Kontakt')}>
          <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 8 }}>
            {funding.contact_email && (
              <li>
                <a href={`mailto:${funding.contact_email}`} onClick={stop} className="md-contact">
                  <Mail size={17} aria-hidden="true" />
                  <span dir="ltr">{funding.contact_email}</span>
                </a>
              </li>
            )}
            {funding.contact_phone && (
              <li>
                <a href={`tel:${funding.contact_phone.replace(/\s/g, '')}`} onClick={stop} className="md-contact">
                  <Phone size={17} aria-hidden="true" />
                  <span dir="ltr">{funding.contact_phone}</span>
                </a>
              </li>
            )}
          </ul>
        </Section>
      )}
    </div>
  );
};
