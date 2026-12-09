import { useState, type CSSProperties, type KeyboardEvent } from 'react';
import { useThumbnailSrc } from '../hooks/useThumbnailSrc';
import { CARD_TINTS, getCategoryColor } from '../tints';
import type { VideoCard } from '../types';
import { MultiPhotoIcon } from './Icons';
import { StarRating } from './StarRating';

interface VideoCardTileProps {
  card: VideoCard;
  accessToken: string | null;
  isHidden: boolean;
  onSelect: (card: VideoCard, element: HTMLElement) => void;
  onRate: (cardId: string, nextRating: number) => void;
  registerRef: (id: string, el: HTMLElement | null) => void;
}

function formatRatioLabel(width: number, height: number): string {
  if (!width || !height) return '';
  const ratio = width / height;
  if (Math.abs(ratio - 16 / 9) < 0.08) return '16:9';
  if (Math.abs(ratio - 9 / 16) < 0.08) return '9:16';
  if (Math.abs(ratio - 4 / 3) < 0.08) return '4:3';
  if (Math.abs(ratio - 3 / 4) < 0.08) return '3:4';
  if (Math.abs(ratio - 1) < 0.06) return '1:1';
  if (Math.abs(ratio - 21 / 9) < 0.14) return '21:9';
  return `${ratio.toFixed(2)}:1`;
}

export function VideoCardTile({
  card,
  accessToken,
  isHidden,
  onSelect,
  onRate,
  registerRef,
}: VideoCardTileProps) {
  const tint = CARD_TINTS[card.tint] ?? CARD_TINTS.cyan;
  const { src: resolvedThumbSrc, isLoading: thumbLoading } = useThumbnailSrc(
    card,
    accessToken,
  );
  const [ratioLabel, setRatioLabel] = useState<string>('');
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const imgFailed = failedSrc === resolvedThumbSrc;
  const displaySrc = imgFailed ? './thumbs/shader-16x9.svg' : resolvedThumbSrc;

  const photoCount = card.cardType === 'photo' ? card.photos?.length ?? 1 : 0;

  const styleVars = {
    '--card-rgb': tint.rgb,
    '--card-glass-bg': tint.glassBg,
    '--card-border': tint.border,
    '--card-border-hover': tint.borderHover,
    '--card-glow': tint.glow,
    '--card-glow-hover': tint.glowHover,
  } as CSSProperties;

  const badgeText =
    card.duration ||
    (card.cardType === 'photo'
      ? 'PHOTO'
      : card.cardType === 'social'
        ? card.platform || 'SOCIAL'
        : undefined);

  const handleKeyDown = (e: KeyboardEvent<HTMLElement>) => {
    if (e.target !== e.currentTarget) return;
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect(card, e.currentTarget);
    }
  };

  return (
    <article
      role="button"
      tabIndex={0}
      ref={(el) => registerRef(card.id, el)}
      className={`video-card ${isHidden ? 'is-hidden-for-modal' : ''}`}
      style={styleVars}
      onClick={(e) => onSelect(card, e.currentTarget)}
      onKeyDown={handleKeyDown}
      aria-label={`Open note: ${card.title}`}
    >
      <div className="card-media-stage">
        <div className={`card-thumb-frame ${thumbLoading ? 'is-loading' : ''}`}>
          <img
            src={displaySrc}
            alt={card.title}
            className="card-thumb-img"
            style={{ opacity: thumbLoading ? 0.35 : 1 }}
            onLoad={(e) => {
              const img = e.currentTarget;
              if (!thumbLoading && !imgFailed) {
                setRatioLabel(formatRatioLabel(img.naturalWidth, img.naturalHeight));
              }
            }}
            onError={() => setFailedSrc(resolvedThumbSrc)}
          />
          {thumbLoading && <div className="thumb-loading-shimmer" aria-hidden="true" />}
          {ratioLabel && <span className="thumb-aspect-chip">{ratioLabel}</span>}
          {photoCount > 1 && (
            <span
              className="thumb-multi-badge"
              title={`${photoCount} photos in this card`}
              aria-label={`${photoCount} photos`}
            >
              <MultiPhotoIcon />
              <span>{photoCount}</span>
            </span>
          )}
          {badgeText && <span className="thumb-meta-chip">{badgeText}</span>}
        </div>
      </div>

      <div className="card-details">
        <h3 className="card-title">{card.title}</h3>

        <StarRating
          value={card.rating ?? 5}
          variant="compact"
          onChange={(next) => onRate(card.id, next)}
        />

        <div className="category-list" aria-label="Categories">
          {card.categories.slice(0, 3).map((cat) => {
            const color = getCategoryColor(cat);
            return (
              <span key={cat} className="category-bubble">
                <span
                  className="category-bubble-dot"
                  style={{
                    backgroundColor: color,
                    boxShadow: `0 0 8px ${color}`,
                  }}
                />
                {cat}
              </span>
            );
          })}
          {card.categories.length > 3 && (
            <span className="category-bubble">+{card.categories.length - 3}</span>
          )}
        </div>
      </div>
    </article>
  );
}
