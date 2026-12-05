import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useThumbnailSrc } from '../hooks/useThumbnailSrc';
import { CARD_TINTS } from '../tints';
import type { CardTint, VideoCard } from '../types';
import { CloseIcon, SyncIcon, UploadIcon } from './Icons';

export interface CardFormSubmitPayload {
  title: string;
  url: string;
  description: string;
  categories: string[];
  tint: CardTint;
  duration?: string;
  thumbnailMode: 'keep' | 'auto' | 'upload' | 'url';
  thumbnailFile?: File | null;
  customThumbnailUrl?: string;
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

export function CardFormModal({
  initialCard,
  accessToken,
  isSaving = false,
  errorMessage = null,
  onSave,
  onClose,
}: CardFormModalProps) {
  const isEditing = Boolean(initialCard);
  const [url, setUrl] = useState(initialCard?.url ?? '');
  const [title, setTitle] = useState(initialCard?.title ?? '');
  const [description, setDescription] = useState(initialCard?.description ?? '');
  const [categoriesRaw, setCategoriesRaw] = useState(
    initialCard?.categories.join(', ') ?? '',
  );
  const [duration, setDuration] = useState(initialCard?.duration ?? '');
  const [tint, setTint] = useState<CardTint>(initialCard?.tint ?? 'cyan');

  const [thumbMode, setThumbMode] = useState<'keep' | 'auto' | 'upload' | 'url'>(
    isEditing ? 'keep' : 'auto',
  );
  const [customThumbnailUrl, setCustomThumbnailUrl] = useState('');
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);

  const currentThumbSrc = useThumbnailSrc(
    initialCard ?? { thumbnailUrl: './thumbs/shader-16x9.svg' },
    accessToken,
  );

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

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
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

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedUrl = url.trim();
    const trimmedTitle = title.trim();
    if (!trimmedUrl || !trimmedTitle) return;

    const normalizedUrl = /^https?:\/\//i.test(trimmedUrl)
      ? trimmedUrl
      : `https://${trimmedUrl}`;

    const parsedCategories = categoriesRaw
      .split(',')
      .map((item) => item.trim())
      .filter(Boolean);

    await onSave(
      {
        title: trimmedTitle,
        description: description.trim(),
        url: normalizedUrl,
        categories: parsedCategories.length > 0 ? parsedCategories : ['Video'],
        tint,
        duration: duration.trim() || undefined,
        thumbnailMode: thumbMode,
        thumbnailFile: thumbMode === 'upload' ? thumbnailFile : null,
        customThumbnailUrl: thumbMode === 'url' ? customThumbnailUrl.trim() : undefined,
      },
      initialCard?.id,
    );
  };

  return (
    <div
      className="form-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? 'Edit video card' : 'Add video card'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <form className="form-modal" onSubmit={handleSubmit}>
        <div className="form-header">
          <h2>{isEditing ? 'Edit Video Card' : 'New Video Note'}</h2>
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
          <label className="field-label">
            Video Link *
            <input
              className="field-input"
              type="text"
              required
              placeholder="https://www.youtube.com/watch?v=..."
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </label>

          <div className="field-row-2">
            <label className="field-label">
              Card Title *
              <input
                className="field-input"
                type="text"
                required
                placeholder="e.g., Raymarching Liquid Glass Reflections"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </label>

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
          </div>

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
                  {isEditing ? 'Re-pull from Link' : 'Auto from Link'}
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
                  Stored in Drive{initialCard.thumbnailFileName ? ` (${initialCard.thumbnailFileName})` : ''}.
                </span>
              </div>
            )}

            {thumbMode === 'auto' && (
              <div className="thumb-mode-hint">
                Automatically extracts the thumbnail image from the video link when you save and uploads it into{' '}
                <code>pin-board-sync-folder/thumbnails/</code>.
                {isEditing ? ' The old thumbnail in Drive will be deleted automatically.' : ''}
              </div>
            )}

            {thumbMode === 'upload' && (
              <div className="thumb-upload-box">
                <label className="secondary-glass-btn" style={{ width: 'fit-content' }}>
                  <UploadIcon />
                  <span>{thumbnailFile ? thumbnailFile.name : 'Choose JPG, PNG, WebP, or SVG'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleFileChange}
                  />
                </label>
                {filePreviewUrl && (
                  <div className="thumb-mode-preview">
                    <img src={filePreviewUrl} alt="Selected upload preview" />
                    <span>Will replace &amp; delete the old Drive thumbnail on save.</span>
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

          <label className="field-label">
            Categories (comma-separated)
            <input
              className="field-input"
              type="text"
              placeholder="UI Design, Motion, Shaders"
              value={categoriesRaw}
              onChange={(e) => setCategoriesRaw(e.target.value)}
            />
          </label>

          <label className="field-label">
            Notes &amp; Timestamps
            <textarea
              className="field-textarea"
              placeholder="Key timestamps, quotes, or thoughts from this video..."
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
