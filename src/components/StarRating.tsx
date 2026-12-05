import { useState, type MouseEvent } from 'react';
import { StarIcon } from './Icons';

interface StarRatingProps {
  value: number;
  variant?: 'compact' | 'expanded' | 'form';
  onChange?: (nextRating: number) => void;
}

export function StarRating({
  value,
  variant = 'compact',
  onChange,
}: StarRatingProps) {
  const [hoverRating, setHoverRating] = useState<number | null>(null);
  const effectiveValue = hoverRating ?? value;

  const handleStarClick = (e: MouseEvent, starIndex: number) => {
    e.stopPropagation();
    onChange?.(starIndex);
  };

  return (
    <div
      className={`rating-glass-bar rating-glass-bar--${variant}`}
      role="group"
      aria-label={`Rating ${value} out of 10 stars`}
      onClick={(e) => e.stopPropagation()}
      onMouseLeave={() => setHoverRating(null)}
    >
      <div className="rating-stars-row">
        {Array.from({ length: 10 }, (_, idx) => {
          const starNum = idx + 1;
          const active = starNum <= effectiveValue;
          return (
            <button
              key={starNum}
              type="button"
              className={`rating-star-btn ${active ? 'is-active' : ''}`}
              aria-label={`Rate ${starNum} out of 10`}
              aria-pressed={starNum <= value}
              onMouseEnter={() => setHoverRating(starNum)}
              onClick={(e) => handleStarClick(e, starNum)}
            >
              <StarIcon
                filled={active}
                width={variant === 'compact' ? 11 : 15}
                height={variant === 'compact' ? 11 : 15}
              />
            </button>
          );
        })}
      </div>
      <span className="rating-value-badge">{effectiveValue}/10</span>
    </div>
  );
}
