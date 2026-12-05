# Reelboard

A liquid-glass dark-mode video link bookmarking & note-taking pinboard synced directly to each user's own Google Drive (`pin-board-sync-folder`).

## Features
- **Public GitHub Pages Ready**: 100% static client-side app with zero backend secrets.
- **Per-User Google Drive Sync**: Every user signs in with their own Google account via Google Identity Services (OAuth 2.0).
  - Creates `pin-board-sync-folder` (with `thumbnails/` and `backups/` subfolders and `reelboard-manifest.json`) automatically if missing.
  - Pulls existing cards & thumbnails on sign-in, auto-syncs after every create/edit/delete, and flushes pending edits on session end (`visibilitychange` / `pagehide`).
- **Stored Thumbnails**: Automatically extracts thumbnails from video links (YouTube, Vimeo, oEmbed, or tinted SVG fallback) or uploaded image files, stores them separately in `pin-board-sync-folder/thumbnails/`, caches them in IndexedDB, and automatically deletes the old Drive thumbnail when replaced.
- **Backup & Sync Controls**: Top-bar **Sync** button + **Backup** button (saves a snapshot inside `pin-board-sync-folder/backups/` and downloads a local JSON file).

## External Setup (Google Cloud + GitHub Pages)
1. **Google Cloud Console**:
   - Create a project and enable **Google Drive API**.
   - Configure **OAuth Consent Screen** (External; add test users while in Testing mode, or publish for public access).
   - Create an **OAuth 2.0 Client ID** (Application type: **Web application**).
   - Under **Authorized JavaScript origins**, add:
     - `http://localhost:5173` (for local dev)
     - `https://<your-github-username>.github.io` (for GitHub Pages)
   - Copy the **Client ID** (`...apps.googleusercontent.com`).
2. **GitHub Repository**:
   - Push this folder to your public GitHub repository (`main` branch).
   - In GitHub **Settings -> Pages -> Source**, select **GitHub Actions**.
   - In GitHub **Settings -> Secrets and variables -> Actions -> Variables**, add a variable named `VITE_GOOGLE_CLIENT_ID` with your OAuth Client ID (no client secret is needed).
   - Trigger/push to `main` so [deploy.yml](.github/workflows/deploy.yml) builds and deploys to GitHub Pages.

## Local Development
```bash
npm install
npm run dev
```
