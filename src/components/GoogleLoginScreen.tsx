import { useState, type FormEvent } from 'react';
import { BrandFilmIcon } from '../components/Icons';
import {
  getConfiguredClientId,
  hasEnvClientId,
  setCustomClientId,
} from '../services/googleAuth';

interface GoogleLoginScreenProps {
  isSigningIn: boolean;
  errorMessage: string | null;
  onSignIn: (clientId: string) => void;
  onContinueLocal: () => void;
}

export function GoogleLoginScreen({
  isSigningIn,
  errorMessage,
  onSignIn,
  onContinueLocal,
}: GoogleLoginScreenProps) {
  const envConfigured = hasEnvClientId();
  const [clientId, setClientId] = useState(() => getConfiguredClientId());
  const [showClientConfig, setShowClientConfig] = useState(!envConfigured && !clientId);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = clientId.trim();
    if (!envConfigured) {
      setCustomClientId(trimmed);
    }
    onSignIn(trimmed);
  };

  return (
    <div className="login-stage">
      <form className="login-card liquid-glass" onSubmit={handleSubmit}>
        <div className="login-brand-row">
          <div className="brand-mark">
            <BrandFilmIcon />
          </div>
          <div>
            <h1 className="brand-title">
              <span>Reelboard</span>
              <span className="brand-serif">video notes</span>
            </h1>
            <p className="brand-subtitle">Personal Google Drive Synced Pinboard</p>
          </div>
        </div>

        <p className="login-copy">
          Sign in with your Google account to access or create your{' '}
          <code>pin-board-sync-folder</code> in Google Drive. Your video links, notes, and
          stored thumbnails stay private to your own Google Drive across all devices.
        </p>

        {(!envConfigured || showClientConfig) && (
          <label className="field-label" style={{ marginBottom: '14px' }}>
            Google OAuth 2.0 Web Client ID
            <input
              className="field-input"
              type="text"
              placeholder="1234567890-abc...apps.googleusercontent.com"
              value={clientId}
              onChange={(e) => setClientId(e.target.value)}
            />
            <span className="login-hint">
              Public Web Client ID from Google Cloud Console (safe for GitHub Pages). Add your
              site origin to Authorized JavaScript origins.
            </span>
          </label>
        )}

        {errorMessage && (
          <div className="drive-feedback is-err" style={{ marginBottom: '14px' }}>
            {errorMessage}
          </div>
        )}

        <button
          type="submit"
          className="google-signin-btn"
          disabled={isSigningIn || !clientId.trim()}
        >
          <GoogleGLogo />
          <span>{isSigningIn ? 'Connecting to Google Drive...' : 'Continue with Google'}</span>
        </button>

        <div className="login-footer-actions">
          {envConfigured && (
            <button
              type="button"
              className="text-link-btn"
              onClick={() => setShowClientConfig((v) => !v)}
            >
              {showClientConfig ? 'Hide OAuth Client ID' : 'Use custom OAuth Client ID'}
            </button>
          )}
          <button type="button" className="text-link-btn" onClick={onContinueLocal}>
            Try offline demo mode
          </button>
        </div>
      </form>
    </div>
  );
}

function GoogleGLogo() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#EA4335"
        d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.04-4.38 3.04-7.48 0-.72-.06-1.42-.19-2.09H12Z"
      />
      <path
        fill="#4285F4"
        d="M12 22c2.7 0 4.97-.9 6.63-2.42l-3.3-2.56c-.91.61-2.08.98-3.33.98-2.56 0-4.73-1.73-5.51-4.05H3.08v2.63A9.99 9.99 0 0 0 12 22Z"
      />
      <path
        fill="#FBBC05"
        d="M6.49 13.95A5.98 5.98 0 0 1 6.18 12c0-.68.12-1.34.31-1.95V7.42H3.08A9.99 9.99 0 0 0 2 12c0 1.61.39 3.14 1.08 4.58l3.41-2.63Z"
      />
      <path
        fill="#34A853"
        d="M12 6c1.47 0 2.79.5 3.83 1.5l2.87-2.87C16.96 2.99 14.7 2 12 2A9.99 9.99 0 0 0 3.08 7.42l3.41 2.63C7.27 7.73 9.44 6 12 6Z"
      />
    </svg>
  );
}
