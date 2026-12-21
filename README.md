# Chat — Self-Chat Vault

A private, single-user, WhatsApp-style personal data-storage web app built for fast capture, organization, and retrieval. Everything runs **local-first in IndexedDB** with zero backend required, and optionally syncs to your private Google Drive `appDataFolder`.

https://nathan00yiu.github.io/mobile_datastorage_chatroom/

---

## Features

- **Responsive PC & Mobile UX**
  - **Desktop:** Split-pane layout with a collapsible 3-level room sidebar, virtualized chat stream, and slide-over search drawer.
  - **Mobile & PWA:** Stack navigation with back button, `visualViewport`-aware composer for virtual keyboards, safe-area inset padding, iOS Home Screen icons (`public/icons/`), and offline Workbox caching via `vite-plugin-pwa`.
  - **Anti-Misclick Feel:** `user-select: none` on app chrome (selectable text only inside message/code content), `touch-action: manipulation`, and an 8px pointer-move threshold (`useSafeTap`) so scrolling never triggers accidental taps.
- **3-Level Nested Chat Rooms**
  - Create top-level rooms and sub-rooms up to **3 levels deep** (`Level 1 → Level 2 → Level 3`) with cycle-safe move validation, pin/archive, delete confirmation dialogs, and real-time room search.
  - Edit room name, emoji icon, and description from the sidebar or room header.
- **WhatsApp-Inspired Stream & Capture**
  - **Rich Bubbles:** Plain text, lazy-highlighted code blocks (Shiki with plain monospace fallback while scrolling), local link cards with inline title editing, interactive checklists, and image/file attachments.
  - **Fast Upload & Paste-to-Create:** Dedicated image and file upload buttons with thumbnail previews, drag-and-drop onto the chat area, and clipboard paste auto-detection for images/files, code snippets, URLs, and markdown checklists.
  - **Ergonomics:** Edit in place, one-click copy, star/pin, stream type filters, and confirmation dialogs before deleting rooms or messages.
- **Custom App Theme & Per-Room Wallpapers**
  - **App Theme Customizer** (front-page palette button): Built-in presets (*Classic WhatsApp Dark*, *Classic WhatsApp Light*, *Midnight Slate*, *Paper Minimal*) and live CSS variable color pickers with real-time WCAG 2.1 contrast checks.
  - **Room Wallpaper Editor** (in-room palette button): Customize background colors or upload custom wallpaper images per room or globally.
- **Virtualized 10k+ Stream & Web Worker Search**
  - Windowed rendering via `@tanstack/react-virtual` with dynamic height measurement and scroll-position preservation.
  - Off-main-thread full-text and `#tag` search (`MiniSearch` in `src/workers/search.worker.ts`) scoped to the current room, room + sub-rooms, or the entire vault (`Cmd/Ctrl + K`).
- **Backups & Optional Google Drive Sync**
  - **Start Screen Choice:** Choose **Continue Local-Only** (strictly IndexedDB) or **Sign in with Google** (least-privilege `https://www.googleapis.com/auth/drive.appdata` scope).
  - **Export & Import:** Lossless JSON vault backup/restore and Markdown + `/attachments` ZIP export (`fflate`), plus IndexedDB storage quota monitoring and orphaned file cleanup.

---

## Tech Stack

- **UI & Build:** React 19, TypeScript (`strict: true`), Vite 6, Tailwind CSS v4, Lucide Icons
- **State & Persistence:** Zustand, Dexie.js v4 (IndexedDB), Zod
- **Performance & Tooling:** `@tanstack/react-virtual`, `minisearch`, `shiki`, `fflate`, `vite-plugin-pwa`
- **Testing & Quality:** Vitest, Testing Library, `fake-indexeddb`, ESLint 9 (`eslint-plugin-boundaries`)

---

## Project Structure

```text
src/
├── app/            # Root shell, ErrorBoundary, responsive PC/mobile layout
├── domain/         # Pure TypeScript models, Zod schemas, 3-level tree & depth guards
├── data/           # Repository interfaces, Dexie IndexedDB repos, JSON/ZIP backup, Google Drive sync
├── features/       # Feature-sliced modules: auth, rooms, stream, composer, search, theme, settings
├── components/ui/  # Domain-agnostic UI primitives (e.g., ConfirmDialog)
├── workers/        # Web Workers (search.worker.ts, media.worker.ts)
├── styles/         # CSS design tokens (--vault-*) & global anti-misclick/safe-area rules
└── utils/          # Clipboard, contrast checker, formatters, ref-counted BlobUrlRegistry, useSafeTap
```

---

## Getting Started

### Prerequisites
- Node.js 20+ and npm

### Local Development
```bash
npm install
npm run dev
```

To test on a phone on the same Wi-Fi network:
```bash
npm run dev -- --host
```

### Scripts
- `npm test` — Run Vitest unit & repository tests
- `npm run lint` — Run ESLint (including layer boundary checks)
- `npm run build` — Type-check (`tsc -b`) and build production bundle + PWA service worker into `dist/`

### Optional: Google Drive Sync
To enable **Sign in with Google** (`drive.appdata` scope), either:
- Set `VITE_GOOGLE_CLIENT_ID=<your-client-id>.apps.googleusercontent.com` in a `.env.local` file, or
- Enter your Google OAuth Client ID directly in the Start Screen or **Vault Settings**.
