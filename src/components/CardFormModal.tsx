import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useThumbnailSrc } from '../hooks/useThumbnailSrc';
import { ensureTypeCategory, getTypeCategoryName } from '../services/localStore';
import { detectSocialProfile } from '../services/socialIcons';
import { CARD_TINTS } from '../tints';
import type { CardTint, CardType, PhotoItem, VideoCard } from '../types';
import { CloseIcon, SyncIcon, UploadIcon } from './Icons';
import { StarRating } from './StarRating';

export interface DraftPhotoEntry {
  id: string;
  kind: 'existing' | 'file' | 'url';
  file?: File;
  url?: string;
  existingItem?: PhotoItem;
}

export interface CardFormSubmitPayload {
  cardType: CardType;
  title: string;
  url: string;
  description: string;
  categories: string[];
  tint: CardTint;
  rating: number;
  duration?: string;
  thumbnailMode: 'keep' | 'auto' | 'upload' | 'url';
  thumbnailFile?: File | null;
  customThumbnailUrl?: string;
  photoEntries?: DraftPhotoEntry[];
  coverPhotoDraftId?: string;
}

interface CardFormModalProps {
  initialCard?: VideoCard | null;
  accessToken: string | null;
  isSaving?: boolean;
  errorMessage?: string | null;
  onSave: (payload: CardFormSubmitPayload, existingId?: string) => Promise<void> | void;
  onClose: () => void;
}

const PRESET_THUMBS = [
  { label: '16:9 Wide', url: './thumbs/shader-16x9.svg' },
  { label: '9:16 Vertical', url: './thumbs/motion-9x16.svg' },
  { label: '4:3 Classic', url: './thumbs/archive-4x3.svg' },
  { label: '1:1 Square', url: './thumbs/spring-1x1.svg' },
  { label: '21:9 Cinema', url: './thumbs/cinema-21x9.svg' },
];

const TYPE_TAGS = new Set(['video', 'photo', 'social']);

function swapTypeTagInText(rawText: string, nextType: CardType): string {
  const nextTag = getTypeCategoryName(nextType);
  const parts = rawText
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)
    .filter((p) => !TYPE_TAGS.has(p.toLowerCase()));
  return [nextTag, ...parts].join(', ');
}

function DraftPhotoThumb({
  entry,
  accessToken,
  isCover,
  onSelectCover,
  onRemove,
}: {
  entry: DraftPhotoEntry;
  accessToken: string | null;
  isCover: boolean;
  onSelectCover: () => void;
  onRemove: () => void;
}) {
  const objectUrl = useMemo(() => {
    if (entry.kind !== 'file' || !entry.file) return null;
    return URL.createObjectURL(entry.file);
  }, [entry]);

  useEffect(() => {
    if (!objectUrl) return;
    return () => URL.revokeObjectURL(objectUrl);
  }, [objectUrl]);

  const { src: resolvedExistingSrc } = useThumbnailSrc(
    entry.existingItem ?? { thumbnailUrl: './thumbs/shader-16x9.svg' },
    accessToken,
  );

  const src =
    entry.kind === 'file'
      ? objectUrl || './thumbs/shader-16x9.svg'
      : entry.kind === 'url'
        ? entry.url || './thumbs/shader-16x9.svg'
        : resolvedExistingSrc;

  return (
    <div className={`draft-photo-tile ${isCover ? 'is-cover' : ''}`}>
      <button
        type="button"
        className="draft-photo-select"
        onClick={onSelectCover}
        title={isCover ? 'Current cover thumbnail' : 'Click to set as card thumbnail'}
      >
        <img src={src} alt="Photo item" />
        <span className={`draft-cover-badge ${isCover ? 'is-active' : ''}`}>
          {isCover ? 'Cover' : 'Set Cover'}
        </span>
      </button>
      <button
        type="button"
        className="draft-photo-remove"
        onClick={onRemove}
        aria-label="Remove photo"
        title="Remove photo"
      >
        <CloseIcon width={11} height={11} />
      </button>
    </div>
  );
}

export function CardFormModal({
  initialCard,
  accessToken,
  isSaving = false,
  errorMessage = null,
  onSave,
  onClose,
}: CardFormModalProps) {
  const isEditing = Boolean(initialCard);
  const initialType: CardType = initialCard?.cardType ?? 'video';

  const [cardType, setCardType] = useState<CardType>(initialType);
  const [url, setUrl] = useState(initialCard?.url ?? '');
  const [title, setTitle] = useState(initialCard?.title ?? '');
  const [description, setDescription] = useState(initialCard?.description ?? '');
  const [categoriesRaw, setCategoriesRaw] = useState(() => {
    if (initialCard) {
      return ensureTypeCategory(initialCard.categories, initialType).join(', ');
    }
    return getTypeCategoryName(initialType);
  });
  const [duration, setDuration] = useState(initialCard?.duration ?? '');
  const [tint, setTint] = useState<CardTint>(initialCard?.tint ?? 'cyan');
  const [rating, setRating] = useState<number>(initialCard?.rating ?? 5);

  const [thumbMode, setThumbMode] = useState<'keep' | 'auto' | 'upload' | 'url'>(() =>
    isEditing ? 'keep' : 'auto',
  );
  const [customThumbnailUrl, setCustomThumbnailUrl] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);

  // Multi-photo state for cardType === 'photo'
  const [photoEntries, setPhotoEntries] = useState<DraftPhotoEntry[]>(() => {
    if (initialCard?.cardType === 'photo') {
      const list =
        initialCard.photos && initialCard.photos.length > 0
          ? initialCard.photos
          : [
              {
                id: 'photo-1',
                thumbnailUrl: initialCard.thumbnailUrl,
                thumbnailFileId: initialCard.thumbnailFileId,
                thumbnailFileName: initialCard.thumbnailFileName,
                thumbnailMimeType: initialCard.thumbnailMimeType,
              },
            ];
      return list.map((item) => ({
        id: item.id,
        kind: 'existing' as const,
        existingItem: item,
      }));
    }
    return [];
  });
  const [coverPhotoDraftId, setCoverPhotoDraftId] = useState<string>(() => {
    if (initialCard?.cardType === 'photo') {
      return initialCard.coverPhotoId || initialCard.photos?.[0]?.id || 'photo-1';
    }
    return '';
  });
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const photoFileInputRef = useRef<HTMLInputElement | null>(null);

  const { src: currentThumbSrc } = useThumbnailSrc(
    initialCard ?? { thumbnailUrl: './thumbs/shader-16x9.svg' },
    accessToken,
  );

  const detectedSocial = useMemo(() => {
    if (cardType !== 'social' || !url.trim()) return null;
    return detectSocialProfile(url);
  }, [cardType, url]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSaving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isSaving, onClose]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    };
  }, [filePreviewUrl]);

  const handleTypeSwitch = (nextType: CardType) => {
    setCardType(nextType);
    setCategoriesRaw((prev) => swapTypeTagInText(prev, nextType));
    if (!isEditing && nextType !== 'photo') {
      setThumbMode('auto');
    }
  };

  const handleSingleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    if (filePreviewUrl) URL.revokeObjectURL(filePreviewUrl);
    setThumbnailFile(file);
    if (file) {
      setFilePreviewUrl(URL.createObjectURL(file));
      setThumbMode('upload');
    } else {
      setFilePreviewUrl(null);
    }
  };

  const handleMultiPhotoFiles = (e: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length === 0) return;

    const added: DraftPhotoEntry[] = files.map((file, idx) => ({
      id: `photo-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'file',
      file,
    }));

    setPhotoEntries((prev) => {
      const next = [...prev, ...added];
      if (!coverPhotoDraftId && next.length > 0) {
        setCoverPhotoDraftId(next[0].id);
      }
      return next;
    });

    if (photoFileInputRef.current) {
      photoFileInputRef.current.value = '';
    }
  };

  const handleAddPhotoUrl = (rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) return;
    const entry: DraftPhotoEntry = {
      id: `photo-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      kind: 'url',
      url: trimmed,
    };
    setPhotoEntries((prev) => {
      const next = [...prev, entry];
      if (!coverPhotoDraftId) setCoverPhotoDraftId(entry.id);
      return next;
    });
    if (rawUrl === photoUrlInput) setPhotoUrlInput('');
  };

  const handleRemovePhoto = (id: string) => {
    setPhotoEntries((prev) => {
      const next = prev.filter((p) => p.id !== id);
      if (coverPhotoDraftId === id) {
        setCoverPhotoDraftId(next[0]?.id || '');
      }
      return next;
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    const trimmedUrl = url.trim();
    if (cardType !== 'photo' && !trimmedUrl) return;

    const normalizedUrl =
      cardType === 'photo'
        ? ''
        : /^https?:\/\//i.test(trimmedUrl)
          ? trimmedUrl
          : `https://${trimmedUrl}`;

    const parsedCategories = categoriesRaw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    const finalCategories = ensureTypeCategory(parsedCategories, cardType);

    await onSave(
      {
        cardType,
        title: trimmedTitle,
        description: description.trim(),
        url: normalizedUrl,
        categories: finalCategories,
        tint,
        rating,
        duration: cardType === 'video' ? duration.trim() || undefined : undefined,
        thumbnailMode: thumbMode,
        thumbnailFile: thumbMode === 'upload' ? thumbnailFile : null,
        customThumbnailUrl: thumbMode === 'url' ? customThumbnailUrl.trim() : undefined,
        photoEntries: cardType === 'photo' ? photoEntries : undefined,
        coverPhotoDraftId: cardType === 'photo' ? coverPhotoDraftId : undefined,
      },
      initialCard?.id,
    );
  };

  return (
    <div
      className="form-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit card' : 'Add new card'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <form className="form-modal" onSubmit={handleSubmit}>
        <div className="form-header">
          <h2>{isEditing ? 'Edit Note Card' : 'New Pinboard Card'}</h2>
          <button
            type="button"
            className="icon-glass-btn"
            aria-label="Close form"
            disabled={isSaving}
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        <div className="form-grid">
          <div className="field-label">
            <span>Card Type</span>
            <div className="segmented-toggle" style={{ width: 'fit-content' }}>
              <button
                type="button"
                className={`segmented-btn ${cardType === 'video' ? 'is-active' : ''}`}
                onClick={() => handleTypeSwitch('video')}
              >
                Video Link
              </button>
              <button
                type="button"
                className={`segmented-btn ${cardType === 'photo' ? 'is-active' : ''}`}
                onClick={() => handleTypeSwitch('photo')}
              >
                Photo (No Link)
              </button>
              <button
                type="button"
                className={`segmented-btn ${cardType === 'social' ? 'is-active' : ''}`}
                onClick={() => handleTypeSwitch('social')}
              >
                Social Media
              </button>
            </div>
          </div>

          {cardType !== 'photo' && (
            <label className="field-label">
              {cardType === 'social' ? 'Social Profile / Post Link *' : 'Video Link *'}
              <input
                className="field-input"
                type="text"
                required
                placeholder={
                  cardType === 'social'
                    ? 'https://onlyfans.com/handle or instagram.com/...'
                    : 'https://www.youtube.com/watch?v=...'
                }
                value={url}
                onChange={(e) => setUrl(e.target.value)}
              />
              {cardType === 'social' && detectedSocial && (
                <div className="social-detect-pill">
                  <span>
                    {detectedSocial.spec
                      ? `Matched platform: ${detectedSocial.platformName}${
                          detectedSocial.handle ? ` (${detectedSocial.handle})` : ''
                        }`
                      : `Unknown platform (${detectedSocial.platformName}) — will assign a random thumbnail`}
                  </span>
                </div>
              )}
            </label>
          )}

          <div className={cardType === 'video' ? 'field-row-2' : ''}>
            <label className="field-label">
              Card Title *
              <input
                className="field-input"
                type="text"
                required
                placeholder={
                  cardType === 'photo'
                    ? 'e.g., Studio Lighting Moodboard'
                    : cardType === 'social'
                      ? 'e.g., Creator Profile / Reference'
                      : 'e.g., Raymarching Liquid Glass Reflections'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

            {cardType === 'video' && (
              <label className="field-label">
                Duration
                <input
                  className="field-input"
                  type="text"
                  placeholder="12:40"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                />
              </label>
            )}
          </div>

          {cardType === 'photo' ? (
            <div className="field-label">
              <span>
                Photos in Card ({photoEntries.length}) — click any photo to choose the card cover thumbnail
              </span>

              <div className="photo-adder-row">
                <label className="secondary-glass-btn" style={{ width: 'fit-content' }}>
                  <UploadIcon />
                  <span>Add Photo(s)</span>
                  <input
                    ref={photoFileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={handleMultiPhotoFiles}
                  />
                </label>

                <div className="photo-url-adder">
                  <input
                    className="field-input"
                    type="text"
                    placeholder="Or paste image URL & click Add..."
                    value={photoUrlInput}
                    onChange={(e) => setPhotoUrlInput(e.target.value)}
                  />
                  <button
                    type="button"
                    className="secondary-glass-btn"
                    onClick={() => handleAddPhotoUrl(photoUrlInput)}
                    disabled={!photoUrlInput.trim()}
                  >
                    Add URL
                  </button>
                </div>
              </div>

              <div className="preset-thumbs">
                {PRESET_THUMBS.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    className="preset-thumb-btn"
                    onClick={() => handleAddPhotoUrl(preset.url)}
                  >
                    + {preset.label}
                  </button>
                ))}
              </div>

              {photoEntries.length > 0 ? (
                <div className="draft-photos-grid">
                  {photoEntries.map((entry) => (
                    <DraftPhotoThumb
                      key={entry.id}
                      entry={entry}
                      accessToken={accessToken}
                      isCover={entry.id === coverPhotoDraftId}
                      onSelectCover={() => setCoverPhotoDraftId(entry.id)}
                      onRemove={() => handleRemovePhoto(entry.id)}
                    />
                  ))}
                </div>
              ) : (
                <div className="thumb-mode-hint">
                  No photos added yet — upload one or multiple photos above, or save to assign a default artwork cover.
                </div>
              )}
            </div>
          ) : (
            <div className="field-label">
              <span>Thumbnail Image (saved to Drive thumbnails/)</span>
              <div className="segmented-toggle" style={{ width: 'fit-content', flexWrap: 'wrap' }}>
                {isEditing && (
                  <button
                    type="button"
                    className={`segmented-btn ${thumbMode === 'keep' ? 'is-active' : ''}`}
                    onClick={() => setThumbMode('keep')}
                  >
                    Keep Current
                  </button>
                )}
                <button
                  type="button"
                  className={`segmented-btn ${thumbMode === 'auto' ? 'is-active' : ''}`}
                  onClick={() => setThumbMode('auto')}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <SyncIcon width={12} height={12} />
                    {cardType === 'social'
                      ? 'Auto Platform Icon'
                      : isEditing
                        ? 'Re-pull from Link'
                        : 'Auto from Link'}
                  </span>
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${thumbMode === 'upload' ? 'is-active' : ''}`}
                  onClick={() => setThumbMode('upload')}
                >
                  Upload Image
                </button>
                <button
                  type="button"
                  className={`segmented-btn ${thumbMode === 'url' ? 'is-active' : ''}`}
                  onClick={() => setThumbMode('url')}
                >
                  Image URL / Preset
                </button>
              </div>

              {thumbMode === 'keep' && initialCard && (
                <div className="thumb-mode-preview">
                  <img src={currentThumbSrc} alt="Current thumbnail" />
                  <span>
                    Stored in Drive
                    {initialCard.thumbnailFileName ? ` (${initialCard.thumbnailFileName})` : ''}.
                  </span>
                </div>
              )}

              {thumbMode === 'auto' && cardType === 'video' && (
                <div className="thumb-mode-hint">
                  Automatically extracts the thumbnail image from the video link when you save and uploads it into{' '}
                  <code>pin-board-sync-folder/thumbnails/</code>.
                  {isEditing ? ' The old thumbnail in Drive will be deleted automatically.' : ''}
                </div>
              )}

              {thumbMode === 'auto' && cardType === 'social' && (
                <div className="thumb-mode-hint">
                  Generates and stores the matching platform icon (YouTube, Instagram, TikTok, X, OnlyFans, Reddit, etc.) with the detected handle, or uses a random thumbnail if the platform is unknown.
                </div>
              )}

              {thumbMode === 'upload' && (
                <div className="thumb-upload-box">
                  <label className="secondary-glass-btn" style={{ width: 'fit-content' }}>
                    <UploadIcon />
                    <span>
                      {thumbnailFile ? thumbnailFile.name : 'Choose JPG, PNG, WebP, or SVG'}
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      style={{ display: 'none' }}
                      onChange={handleSingleFileChange}
                    />
                  </label>
                  {filePreviewUrl && (
                    <div className="thumb-mode-preview">
                      <img src={filePreviewUrl} alt="Selected upload preview" />
                      <span>
                        {isEditing
                          ? 'Will replace & delete the old Drive thumbnail on save.'
                          : 'Will be stored inside Drive thumbnails/.'}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {thumbMode === 'url' && (
                <>
                  <input
                    className="field-input"
                    type="text"
                    placeholder="https://example.com/image.jpg or select a preset"
                    value={customThumbnailUrl}
                    onChange={(e) => setCustomThumbnailUrl(e.target.value)}
                  />
                  <div className="preset-thumbs">
                    {PRESET_THUMBS.map((preset) => (
                      <button
                        key={preset.url}
                        type="button"
                        className="preset-thumb-btn"
                        onClick={() => setCustomThumbnailUrl(preset.url)}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          <label className="field-label">
            Categories (comma-separated)
            <input
              className="field-input"
              type="text"
              placeholder="Video, UI Design, Motion"
              value={categoriesRaw}
              onChange={(e) => setCategoriesRaw(e.target.value)}
            />
          </label>

          <div className="field-label">
            <span>Rating (10 Stars)</span>
            <StarRating value={rating} variant="form" onChange={setRating} />
          </div>

          <label className="field-label">
            Notes &amp; Details
            <textarea
              className="field-textarea"
              placeholder="Notes, timestamps, quotes, or reminders..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </label>

          <div className="field-label">
            <span>Liquid Glass Tint</span>
            <div className="tint-picker">
              {(Object.keys(CARD_TINTS) as CardTint[]).map((key) => {
                const token = CARD_TINTS[key];
                const selected = tint === key;
                return (
                  <button
                    key={key}
                    type="button"
                    title={token.label}
                    aria-label={token.label}
                    className={`tint-swatch ${selected ? 'is-selected' : ''}`}
                    style={{
                      background: `radial-gradient(circle at 30% 30%, #ffffff55, ${token.hex})`,
                      boxShadow: selected ? `0 0 18px ${token.hex}` : `0 0 8px ${token.hex}44`,
                    }}
                    onClick={() => setTint(key)}
                  />
                );
              })}
            </div>
          </div>

          {errorMessage && <div className="drive-feedback is-err">{errorMessage}</div>}
        </div>

        <div className="form-actions">
          <button
            type="button"
            className="secondary-glass-btn"
            disabled={isSaving}
            onClick={onClose}
          >
            Cancel
          </button>
          <button type="submit" className="primary-glass-btn" disabled={isSaving}>
            {isSaving
              ? 'Saving & Syncing...'
              : isEditing
                ? 'Save & Sync'
                : 'Save & Sync Card'}
          </button>
        </div>
      </form>
    </div>
  );
}
