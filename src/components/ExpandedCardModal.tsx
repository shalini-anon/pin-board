import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import { useThumbnailSrc } from '../hooks/useThumbnailSrc';
import { CARD_TINTS, getCategoryColor } from '../tints';
import type { PhotoItem, VideoCard } from '../types';
import { detectPlatform, extractYouTubeId, getDisplayDomain } from '../utils';
import {
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  ExternalLinkIcon,
  LinkIcon,
  PlayIcon,
  TrashIcon,
} from './Icons';
import { StarRating } from './StarRating';

interface ExpandedCardModalProps {
  card: VideoCard;
  accessToken: string | null;
  sourceRect: DOMRect;
  getTargetRect: (id: string) => DOMRect | null;
  onCloseComplete: () => void;
  onEdit: (card: VideoCard) => void;
  onDelete: (id: string) => void;
  onRate: (cardId: string, nextRating: number) => void;
}

function GalleryStripThumb({
  item,
  accessToken,
  isActive,
  isCover,
  onSelect,
}: {
  item: PhotoItem;
  accessToken: string | null;
  isActive: boolean;
  isCover: boolean;
  onSelect: () => void;
}) {
  const { src } = useThumbnailSrc(item, accessToken);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  return (
    <button
      type="button"
      className={`expanded-gallery-thumb ${isActive ? 'is-active' : ''}`}
      onClick={onSelect}
      title={isCover ? 'Cover photo' : 'View photo'}
    >
      <img
        src={failedSrc === src ? './thumbs/shader-16x9.svg' : src}
        alt=""
        onError={() => setFailedSrc(src)}
      />
      {isCover && <span className="gallery-cover-dot" title="Cover thumbnail" />}
    </button>
  );
}

export function ExpandedCardModal({
  card,
  accessToken,
  sourceRect,
  getTargetRect,
  onCloseComplete,
  onEdit,
  onDelete,
  onRate,
}: ExpandedCardModalProps) {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const modalCardRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const toolbarRef = useRef<HTMLDivElement | null>(null);
  const isClosingRef = useRef(false);

  const photoItems = useMemo<PhotoItem[]>(() => {
    if (card.cardType === 'photo' && card.photos && card.photos.length > 0) {
      return card.photos;
    }
    return [
      {
        id: 'cover',
        thumbnailUrl: card.thumbnailUrl,
        thumbnailFileId: card.thumbnailFileId,
        thumbnailFileName: card.thumbnailFileName,
        thumbnailMimeType: card.thumbnailMimeType,
      },
    ];
  }, [card]);

  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);
  const activePhotoIndex = useMemo(() => {
    if (selectedPhotoId) {
      const selectedIdx = photoItems.findIndex((p) => p.id === selectedPhotoId);
      if (selectedIdx >= 0) return selectedIdx;
    }
    if (card.coverPhotoId) {
      const coverIdx = photoItems.findIndex((p) => p.id === card.coverPhotoId);
      if (coverIdx >= 0) return coverIdx;
    }
    return 0;
  }, [card.coverPhotoId, photoItems, selectedPhotoId]);

  const stepPhoto = useCallback(
    (delta: number) => {
      if (photoItems.length <= 1) return;
      const nextIdx = (activePhotoIndex + delta + photoItems.length) % photoItems.length;
      setSelectedPhotoId(photoItems[nextIdx].id);
    },
    [activePhotoIndex, photoItems],
  );

  const activePhoto = photoItems[activePhotoIndex] ?? photoItems[0];
  const { src: resolvedThumbSrc, isLoading: thumbLoading } = useThumbnailSrc(
    activePhoto,
    accessToken,
  );

  const [copied, setCopied] = useState(false);
  const [showEmbed, setShowEmbed] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const displayThumbSrc =
    failedSrc === resolvedThumbSrc ? './thumbs/shader-16x9.svg' : resolvedThumbSrc;

  const tint = CARD_TINTS[card.tint] ?? CARD_TINTS.cyan;
  const hasLink = Boolean(card.url && card.url.trim());
  const ytId = hasLink && card.cardType === 'video' ? extractYouTubeId(card.url) : null;
  const platform =
    card.cardType === 'photo'
      ? photoItems.length > 1
        ? `Photo Set (${photoItems.length})`
        : 'Photo Note'
      : card.platform || (hasLink ? detectPlatform(card.url) : 'Note');

  const styleVars = {
    '--card-rgb': tint.rgb,
    '--card-glass-bg': tint.glassBg,
    '--card-border': tint.border,
    '--card-border-hover': tint.borderHover,
    '--card-glow': tint.glow,
    '--card-glow-hover': tint.glowHover,
  } as CSSProperties;

  useLayoutEffect(() => {
    const backdrop = backdropRef.current;
    const modalCard = modalCardRef.current;
    const body = bodyRef.current;
    if (!backdrop || !modalCard) return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    const lastRect = modalCard.getBoundingClientRect();

    modalCard.style.position = 'fixed';
    modalCard.style.margin = '0';
    modalCard.style.left = `${lastRect.left}px`;
    modalCard.style.top = `${lastRect.top}px`;
    modalCard.style.width = `${lastRect.width}px`;
    modalCard.style.height = `${lastRect.height}px`;

    const backdropAnim = backdrop.animate([{ opacity: 0 }, { opacity: 1 }], {
      duration: 340,
      easing: 'ease-out',
      fill: 'forwards',
    });

    const cardAnim = modalCard.animate(
      [
        {
          left: `${sourceRect.left}px`,
          top: `${sourceRect.top}px`,
          width: `${sourceRect.width}px`,
          height: `${sourceRect.height}px`,
          borderRadius: '24px',
        },
        {
          left: `${lastRect.left}px`,
          top: `${lastRect.top}px`,
          width: `${lastRect.width}px`,
          height: `${lastRect.height}px`,
          borderRadius: '28px',
        },
      ],
      {
        duration: 440,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    );

    const bodyAnim = body?.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      {
        duration: 280,
        delay: 130,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'both',
      },
    );

    cardAnim.onfinish = () => {
      modalCard.style.position = '';
      modalCard.style.margin = '';
      modalCard.style.left = '';
      modalCard.style.top = '';
      modalCard.style.width = '';
      modalCard.style.height = '';
    };

    return () => {
      backdropAnim.cancel();
      cardAnim.cancel();
      bodyAnim?.cancel();
      modalCard.style.position = '';
      modalCard.style.margin = '';
      modalCard.style.left = '';
      modalCard.style.top = '';
      modalCard.style.width = '';
      modalCard.style.height = '';
    };
  }, [sourceRect]);

  const handleClose = useCallback(() => {
    if (isClosingRef.current) return;
    isClosingRef.current = true;

    const backdrop = backdropRef.current;
    const modalCard = modalCardRef.current;
    const body = bodyRef.current;
    const toolbar = toolbarRef.current;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!backdrop || !modalCard || prefersReduced) {
      onCloseComplete();
      return;
    }

    const currentRect = modalCard.getBoundingClientRect();
    const targetRect = getTargetRect(card.id) ?? sourceRect;

    modalCard.style.position = 'fixed';
    modalCard.style.margin = '0';
    modalCard.style.left = `${currentRect.left}px`;
    modalCard.style.top = `${currentRect.top}px`;
    modalCard.style.width = `${currentRect.width}px`;
    modalCard.style.height = `${currentRect.height}px`;
    modalCard.style.overflow = 'hidden';

    body?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 140,
      easing: 'ease-out',
      fill: 'forwards',
    });

    toolbar?.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 120,
      easing: 'ease-out',
      fill: 'forwards',
    });

    backdrop.animate([{ opacity: 1 }, { opacity: 0 }], {
      duration: 360,
      easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
      fill: 'forwards',
    });

    const closeAnim = modalCard.animate(
      [
        {
          left: `${currentRect.left}px`,
          top: `${currentRect.top}px`,
          width: `${currentRect.width}px`,
          height: `${currentRect.height}px`,
          borderRadius: '28px',
        },
        {
          left: `${targetRect.left}px`,
          top: `${targetRect.top}px`,
          width: `${targetRect.width}px`,
          height: `${targetRect.height}px`,
          borderRadius: '24px',
        },
      ],
      {
        duration: 390,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      },
    );

    closeAnim.onfinish = () => {
      onCloseComplete();
    };
  }, [card.id, getTargetRect, onCloseComplete, sourceRect]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleClose();
      } else if (photoItems.length > 1 && e.key === 'ArrowLeft') {
        stepPhoto(-1);
      } else if (photoItems.length > 1 && e.key === 'ArrowRight') {
        stepPhoto(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = prevOverflow;
    };
  }, [handleClose, photoItems.length, stepPhoto]);

  const handleCopyLink = async () => {
    if (!hasLink) return;
    try {
      await navigator.clipboard.writeText(card.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const formattedDate = (() => {
    const d = new Date(card.createdAt);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  })();

  return (
    <div
      ref={backdropRef}
      className="modal-backdrop"
      style={styleVars}
      role="dialog"
      aria-modal="true"
      aria-label={card.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div ref={modalCardRef} className="expanded-card">
        <div ref={toolbarRef} className="expanded-toolbar">
          <button
            type="button"
            className="icon-glass-btn"
            title="Edit card"
            aria-label="Edit card"
            onClick={() => onEdit(card)}
          >
            <EditIcon />
          </button>

          {confirmDelete ? (
            <button
              type="button"
              className="secondary-glass-btn"
              style={{
                background: 'rgba(239, 68, 68, 0.28)',
                borderColor: 'rgba(248, 113, 113, 0.6)',
                color: '#fee2e2',
              }}
              onClick={() => onDelete(card.id)}
            >
              Confirm Delete
            </button>
          ) : (
            <button
              type="button"
              className="icon-glass-btn is-danger"
              title="Delete card"
              aria-label="Delete card"
              onClick={() => setConfirmDelete(true)}
            >
              <TrashIcon />
            </button>
          )}

          <button
            type="button"
            className="icon-glass-btn"
            title="Close (Esc)"
            aria-label="Close card details"
            onClick={handleClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="expanded-scroll">
          <div className="expanded-media-stage">
            {showEmbed && ytId ? (
              <div className="expanded-embed-wrap">
                <iframe
                  src={`https://www.youtube.com/embed/${ytId}?autoplay=1`}
                  title={card.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
            ) : (
              <>
                {photoItems.length > 1 && (
                  <button
                    type="button"
                    className="gallery-nav-btn gallery-nav-btn--prev"
                    aria-label="Previous photo"
                    onClick={() => stepPhoto(-1)}
                  >
                    <ChevronLeftIcon />
                  </button>
                )}

                <div className="expanded-thumb-frame">
                  <img
                    src={displayThumbSrc}
                    alt={card.title}
                    className="expanded-thumb-img"
                    style={{ opacity: thumbLoading ? 0.45 : 1 }}
                    onError={() => setFailedSrc(resolvedThumbSrc)}
                  />
                  {thumbLoading && (
                    <div className="thumb-loading-shimmer" aria-hidden="true" />
                  )}
                  {ytId && (
                    <button
                      type="button"
                      className="embed-toggle-btn"
                      onClick={() => setShowEmbed(true)}
                    >
                      <PlayIcon />
                      Preview Player
                    </button>
                  )}
                  {photoItems.length > 1 && (
                    <span className="thumb-meta-chip">
                      {activePhotoIndex + 1} / {photoItems.length}
                    </span>
                  )}
                </div>

                {photoItems.length > 1 && (
                  <button
                    type="button"
                    className="gallery-nav-btn gallery-nav-btn--next"
                    aria-label="Next photo"
                    onClick={() => stepPhoto(1)}
                  >
                    <ChevronRightIcon />
                  </button>
                )}
              </>
            )}
          </div>

          {photoItems.length > 1 && (
            <div className="expanded-gallery-strip" aria-label="Photos in this card">
              {photoItems.map((item, idx) => (
                <GalleryStripThumb
                  key={item.id}
                  item={item}
                  accessToken={accessToken}
                  isActive={idx === activePhotoIndex}
                  isCover={item.id === (card.coverPhotoId || photoItems[0].id)}
                  onSelect={() => setSelectedPhotoId(item.id)}
                />
              ))}
            </div>
          )}

          <div ref={bodyRef} className="expanded-body">
            <div className="expanded-meta-row">
              <span className="platform-tag">{platform}</span>
              {card.socialHandle && <span>{card.socialHandle}</span>}
              {card.duration && <span>{card.duration}</span>}
              {formattedDate && <span>Saved {formattedDate}</span>}
            </div>

            <h2 className="expanded-title">{card.title}</h2>

            <StarRating
              value={card.rating ?? 5}
              variant="expanded"
              onChange={(next) => onRate(card.id, next)}
            />

            {card.categories.length > 0 && (
              <div className="expanded-categories">
                {card.categories.map((cat) => {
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
              </div>
            )}

            <p className="expanded-description">
              {card.description || 'No notes added yet for this card.'}
            </p>

            {hasLink && (
              <div className="expanded-link-row">
                <a
                  href={card.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="video-url-anchor"
                  title={card.url}
                >
                  <LinkIcon style={{ flexShrink: 0 }} />
                  <span>{getDisplayDomain(card.url)}</span>
                </a>

                <div className="link-actions">
                  <button
                    type="button"
                    className="secondary-glass-btn"
                    onClick={handleCopyLink}
                  >
                    {copied ? <CheckIcon /> : <CopyIcon />}
                    {copied ? 'Copied' : 'Copy Link'}
                  </button>
                  <a
                    href={card.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="primary-glass-btn"
                    style={{ height: '34px', padding: '0 14px', fontSize: '0.78rem' }}
                  >
                    {card.cardType === 'social' ? 'Open Profile' : 'Open Video'}
                    <ExternalLinkIcon />
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
