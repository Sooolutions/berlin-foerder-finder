import { Check, FileCheck2, Laptop, MapPin } from 'lucide-react';
import type { Funding } from '@/hooks/useFundingResults';
import { CategoryChip, CtaPill } from './DetailParts';
import { categoryOf, districtLabel, keepDash, quickFactsOf, schemeOf } from './resultsTheme';
import { tr } from '@/i18n/LanguageContext';

const FONT = 'var(--md-font)';
const DFONT = 'var(--md-font-display)';

/* ------------------------------------------------------------------ *
 * Merkmale, die man vor dem Öffnen wissen will: Ort, Online-Antrag,
 * ob Unterlagen nötig sind
 * ------------------------------------------------------------------ */
export const FactLine = ({ funding, district, size = 13 }: { funding: Funding; district: string; size?: number }) => {
  const q = quickFactsOf(funding);
  const item: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', gap: 5, whiteSpace: 'nowrap' };
  const icon = size + 1;
  return (
    <div
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '4px 14px',
        font: `500 ${size}px/1.4 ${FONT}`,
        color: 'var(--md-ink-3)',
      }}
    >
      <span style={item}>
        <MapPin size={icon} aria-hidden="true" style={{ flex: 'none' }} />
        {districtLabel(funding, district)}
      </span>
      {q.online && (
        <span style={item}>
          <Laptop size={icon} aria-hidden="true" style={{ flex: 'none' }} />
          {tr('Online möglich')}
        </span>
      )}
      {q.ohneUnterlagen && (
        <span style={item}>
          <FileCheck2 size={icon} aria-hidden="true" style={{ flex: 'none' }} />
          {tr('Ohne Unterlagen')}
        </span>
      )}
    </div>
  );
};

/** Titel als Knopf: seine Fläche reicht über die ganze Karte (md-card-hit) */
const HitTitle = ({
  funding,
  onOpen,
  style,
  className,
}: {
  funding: Funding;
  onOpen: () => void;
  style: React.CSSProperties;
  className?: string;
}) => (
  <h3 className={className} style={{ margin: 0, ...style }}>
    <button type="button" className="md-card-hit" onClick={onOpen} aria-haspopup="dialog">
      {keepDash(funding.title)}
    </button>
  </h3>
);

/* ------------------------------------------------------------------ *
 * Kachel im Raster der Gruppen (Computer)
 * Oben weiß, unten ein Streifen in der Kategoriefarbe mit Betrag und Merkmalen
 * ------------------------------------------------------------------ */
export const OfferTile = ({ funding, district, onOpen }: { funding: Funding; district: string; onOpen: () => void }) => {
  const scheme = schemeOf(funding);
  return (
    <article className="md-card">
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '18px 20px 16px' }}>
        <CategoryChip funding={funding} label={categoryOf(funding)} small />
        <HitTitle
          funding={funding}
          onOpen={onOpen}
          className="line-clamp-3"
          style={{ marginTop: 14, font: `800 19px/1.2 ${DFONT}`, letterSpacing: '-0.015em', color: 'var(--md-ink)' }}
        />
        <div
          style={{
            marginTop: 6,
            font: `500 13.5px/1.4 ${FONT}`,
            color: 'var(--md-ink-4)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {funding.organization}
        </div>
        <p className="line-clamp-2" style={{ margin: '10px 0 0', font: `400 14.5px/1.5 ${FONT}`, color: 'var(--md-ink-3)' }}>
          {funding.description}
        </p>
      </div>
      <div style={{ background: scheme.cardBg, borderTop: `1px solid ${scheme.cardBorder}`, padding: '11px 20px 13px' }}>
        {funding.amount && (
          <div
            title={funding.amount}
            style={{
              font: `700 14px/1.35 ${FONT}`,
              color: scheme.ink,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
              marginBottom: 5,
            }}
          >
            {funding.amount}
          </div>
        )}
        <FactLine funding={funding} district={district} size={12.5} />
      </div>
    </article>
  );
};

/* ------------------------------------------------------------------ *
 * Zeile der Rangliste neben dem Top-Treffer: Platz, Titel, Anbieter, Thema
 * ------------------------------------------------------------------ */
export const RankRow = ({
  funding,
  rank,
  district,
  onOpen,
}: {
  funding: Funding;
  rank: number;
  district: string;
  onOpen: () => void;
}) => {
  const scheme = schemeOf(funding);
  return (
    <article className="md-card" style={{ flexDirection: 'row', gap: 14, padding: '15px 18px 15px 16px' }}>
      <div
        aria-hidden="true"
        style={{
          flex: 'none',
          width: 26,
          font: `800 30px/1 ${DFONT}`,
          letterSpacing: '-0.04em',
          color: 'var(--md-ink-5)',
          paddingTop: 1,
        }}
      >
        {rank}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <HitTitle
          funding={funding}
          onOpen={onOpen}
          className="line-clamp-2"
          style={{ font: `800 17px/1.22 ${DFONT}`, letterSpacing: '-0.012em', color: 'var(--md-ink)' }}
        />
        <div
          style={{
            marginTop: 4,
            font: `500 13px/1.4 ${FONT}`,
            color: 'var(--md-ink-4)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {funding.organization}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '6px 12px', marginTop: 10 }}>
          <CategoryChip funding={funding} label={categoryOf(funding)} small />
          {funding.amount ? (
            <span
              title={funding.amount}
              style={{
                minWidth: 0,
                maxWidth: '100%',
                font: `700 13px/1.3 ${FONT}`,
                color: scheme.ink,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {funding.amount}
            </span>
          ) : (
            <FactLine funding={funding} district={district} size={12.5} />
          )}
        </div>
      </div>
    </article>
  );
};

/* ------------------------------------------------------------------ *
 * Gelber Aufkleber wie auf der Startseite
 * ------------------------------------------------------------------ */
export const TopSticker = ({ size = 96 }: { size?: number }) => (
  <div
    className="md-sticker"
    style={{
      position: 'absolute',
      top: -Math.round(size * 0.24),
      insetInlineStart: -Math.round(size * 0.18),
      zIndex: 2,
      width: size,
      height: size,
      borderRadius: '50%',
      background: 'var(--md-sun)',
      color: 'var(--md-ink)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 2,
      padding: 10,
      textAlign: 'center',
      font: `800 ${size >= 90 ? 12.5 : 11}px/1.08 ${DFONT}`,
      transform: 'rotate(-8deg)',
      boxShadow: 'var(--md-shadow-md)',
      pointerEvents: 'none',
    }}
  >
    <Check size={size >= 90 ? 20 : 16} strokeWidth={3} aria-hidden="true" />
    <span>{tr('Top-Treffer')}</span>
  </div>
);

/* ------------------------------------------------------------------ *
 * Top-Treffer: die Karte aus dem Stapel der Startseite, in der
 * Kategoriefarbe, mit Aufkleber. Das einzige laute Element der Seite.
 * ------------------------------------------------------------------ */
export const HeroCard = ({
  funding,
  district,
  onOpen,
  sticker = true,
  compact = false,
  surface = false,
}: {
  funding: Funding;
  district: string;
  onOpen: () => void;
  sticker?: boolean;
  compact?: boolean;
  /** helle Fläche statt Kategoriefarbe, etwa vorne auf dem Stapel der Story-Ansicht */
  surface?: boolean;
}) => {
  const scheme = schemeOf(funding);
  return (
    <div style={{ position: 'relative', height: '100%' }}>
      {sticker && <TopSticker size={compact ? 74 : 96} />}
      <article
        className="md-card md-card-hero"
        style={{
          height: '100%',
          background: surface ? 'var(--md-surface)' : scheme.cardBg,
          borderColor: surface ? 'var(--md-line-strong)' : scheme.cardBorder,
          padding: compact ? '22px 20px 20px' : '30px 36px 32px',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'flex-end', minHeight: compact ? 28 : 32 }}>
          <CategoryChip funding={funding} label={categoryOf(funding)} small={compact} />
        </div>
        <HitTitle
          funding={funding}
          onOpen={onOpen}
          style={{
            marginTop: compact ? 16 : 22,
            font: `800 ${compact ? 'clamp(24px, 6.4vw, 28px)' : 'clamp(28px, 2.5vw, 38px)'}/1.05 ${DFONT}`,
            letterSpacing: '-0.03em',
            color: scheme.ink,
            maxWidth: compact ? undefined : '30ch',
          }}
        />
        <div style={{ marginTop: 10, font: `500 ${compact ? 14 : 15}px/1.4 ${FONT}`, color: 'var(--md-ink-3)' }}>
          {funding.organization}
        </div>
        <p
          className={compact ? 'line-clamp-4' : 'line-clamp-5'}
          style={{
            margin: compact ? '14px 0 0' : '18px 0 0',
            font: `400 ${compact ? 15 : 17}px/1.6 ${FONT}`,
            color: 'var(--md-ink-2)',
            maxWidth: '58ch',
          }}
        >
          {funding.description}
        </p>
        <div style={{ flex: 1, minHeight: compact ? 16 : 22 }} />
        <div style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '10px 16px' }}>
          {funding.amount && (
            <span
              title={funding.amount}
              style={{
                maxWidth: '100%',
                font: `700 ${compact ? 14 : 15}px/1.3 ${FONT}`,
                color: scheme.ink,
                background: surface ? scheme.chipBg : '#fff',
                border: `1px solid ${scheme.cardBorder}`,
                padding: '8px 14px',
                borderRadius: 99,
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {funding.amount}
            </span>
          )}
          <FactLine funding={funding} district={district} size={compact ? 13 : 14} />
        </div>
        <div style={{ marginTop: compact ? 18 : 24 }}>
          <CtaPill label={tr('Details ansehen')} block={compact} />
        </div>
      </article>
    </div>
  );
};

/* ------------------------------------------------------------------ *
 * Karte im Wischband (Handy)
 * ------------------------------------------------------------------ */
export const RailCard = ({ funding, district, onOpen }: { funding: Funding; district: string; onOpen: () => void }) => {
  const scheme = schemeOf(funding);
  return (
    <article className="md-card snap-start" style={{ flex: 'none', width: 214, minHeight: 184 }}>
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', padding: '14px 16px 12px' }}>
        <CategoryChip funding={funding} label={categoryOf(funding)} small />
        <HitTitle
          funding={funding}
          onOpen={onOpen}
          className="line-clamp-3"
          style={{ marginTop: 12, font: `800 16.5px/1.2 ${DFONT}`, letterSpacing: '-0.012em', color: 'var(--md-ink)' }}
        />
        <div
          style={{
            marginTop: 5,
            font: `500 12.5px/1.4 ${FONT}`,
            color: 'var(--md-ink-4)',
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
          }}
        >
          {funding.organization}
        </div>
      </div>
      <div
        title={funding.amount ?? undefined}
        style={{
          background: scheme.cardBg,
          borderTop: `1px solid ${scheme.cardBorder}`,
          padding: '8px 16px 10px',
          font: `${funding.amount ? 700 : 500} 12.5px/1.35 ${FONT}`,
          color: funding.amount ? scheme.ink : 'var(--md-ink-3)',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {funding.amount ?? districtLabel(funding, district)}
      </div>
    </article>
  );
};
