import { useState, type CSSProperties } from 'react';
import { useThumbnailSrc } from '../hooks/useThumbnailSrc';
import { CARD_TINTS, getCategoryColor } from '../tints';
import type { CategoryStyle, VideoCard } from '../types';

interface VideoCardTileProps {
  card: VideoCard;
  accessToken: string | null;
  categoryStyle: CategoryStyle;
  isHidden: boolean;
  onSelect: (card: VideoCard, element: HTMLElement) => void;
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
  categoryStyle,
  isHidden,
  onSelect,
  registerRef,
}: VideoCardTileProps) {
  const tint = CARD_TINTS[card.tint] ?? CARD_TINTS.cyan;
  const resolvedThumbSrc = useThumbnailSrc(card, accessToken);
  const [ratioLabel, setRatioLabel] = useState<string>('');
  const [imgError, setImgError] = useState(false);

  const styleVars = {
    '--card-rgb': tint.rgb,
    '--card-glass-bg': tint.glassBg,
    '--card-border': tint.border,
    '--card-border-hover': tint.borderHover,
    '--card-glow': tint.glow,
    '--card-glow-hover': tint.glowHover,
  } as CSSProperties;

  return (
    <button
      type="button"
      ref={(el) => registerRef(card.id, el)}
      className={`video-card ${isHidden ? 'is-hidden-for-modal' : ''}`}
      style={styleVars}
      onClick={(e) => onSelect(card, e.currentTarget)}
      aria-label={`Open video note: ${card.title}`}
    >
      <div className="card-media-stage">
        <div className="card-thumb-frame">
          <img
            src={imgError ? './thumbs/shader-16x9.svg' : resolvedThumbSrc}
            alt={card.title}
            className="card-thumb-img"
            loading="lazy"
            onLoad={(e) => {
              const img = e.currentTarget;
              setImgError(false);
              setRatioLabel(formatRatioLabel(img.naturalWidth, img.naturalHeight));
            }}
            onError={() => setImgError(true)}
          />
          {ratioLabel && <span className="thumb-aspect-chip">{ratioLabel}</span>}
          {card.duration && <span className="thumb-meta-chip">{card.duration}</span>}
        </div>
      </div>

      <div className="card-details">
        <h3 className="card-title">{card.title}</h3>

        {categoryStyle === 'bubbles' ? (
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
        ) : (
          <div className="category-bars" aria-label="Categories">
            {card.categories.slice(0, 3).map((cat) => {
              const color = getCategoryColor(cat);
              return (
                <div key={cat} className="category-bar-item" title={cat}>
                  <div
                    className="category-bar-line"
                    style={{
                      backgroundColor: color,
                      boxShadow: `0 0 10px ${color}66`,
                    }}
                  />
                  <span className="category-bar-label">{cat}</span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </button>
  );
}
