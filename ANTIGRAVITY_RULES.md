# ANTIGRAVITY_RULES.md — ChatVault (`self-chat-vault`) Engineering Rules & Architecture Guide

This document is the authoritative reference for working on **ChatVault** (`self-chat-vault`), a local-first, WhatsApp-style personal data-storage web app and PWA. Read and follow every rule below before making any change.

---

## 1. Tech Stack, Folder Structure & Naming Conventions

### 1.1 Exact Tech Stack

| Layer | Technology / Library | Version (from `package.json`) | Purpose |
| --- | --- | --- | --- |
| **UI Framework** | React & React DOM | `^19.0.0` | Component rendering (`StrictMode`, `react-jsx`) |
| **Language** | TypeScript | `^5.7.3` | Strict typing (`strict`, `noUncheckedIndexedAccess`, `noUnusedLocals`, `noUnusedParameters`, `noFallthroughCasesInSwitch`) |
| **Build & PWA** | Vite, `@vitejs/plugin-react`, `vite-plugin-pwa` | `^6.1.0`, `^4.3.4`, `^2.0.0` | Bundling, HMR, Workbox `autoUpdate` service worker, GitHub Pages base path |
| **Styling & Icons** | Tailwind CSS v4 (`@tailwindcss/vite`), CSS custom properties (`--vault-*`), `lucide-react` | `^4.0.6`, `^0.475.0` | Utility styling, live theme tokens, mobile safe-area & gesture CSS, iconography |
| **State Management** | Zustand | `^5.0.3` | Feature-scoped client stores (`auth`, `rooms`, `stream`, `search`, `theme`) |
| **Local Persistence** | Dexie.js (IndexedDB) | `^4.0.11` | Primary local-first database (`SelfChatVaultDB`) behind repository interfaces |
| **Validation & IDs** | Zod, `ulid` | `^3.24.2`, `^2.3.0` | Runtime domain/import schema validation & time-sortable entity IDs |
| **Cloud Sync (Optional)** | Google Identity Services (GIS) OAuth2 + Drive REST API v3 | Runtime GIS script | Zero-backend optional snapshot sync to private `drive.appdata` (`appDataFolder`) |
| **Virtualization & Search** | `@tanstack/react-virtual`, `minisearch` | `^3.15.4`, `^7.2.0` | Windowed 10k+ message stream; off-main-thread Web Worker full-text & `#tag` search |
| **Rich Content & Export** | `shiki`, `fflate` | `^4.7.0`, `^0.8.4` | Lazy syntax highlighting (`github-dark-default`); Markdown + attachments ZIP export |
| **Testing** | Vitest, `jsdom`, `@testing-library/react`, `@testing-library/jest-dom`, `fake-indexeddb` | `^3.0.6`, `^26.0.0`, `^16.2.0`, `^6.6.3`, `^6.0.0` | Unit, store, repository, and backup/export tests |
| **Linting & Formatting** | ESLint 9 (`typescript-eslint`, `eslint-plugin-react-hooks`, `eslint-plugin-boundaries`), Prettier | `^9.20.0`, `^8.24.1`, `^5.1.0`, `^5.0.1`, `^3.5.1` | Static analysis, React hooks safety, architectural boundary enforcement, formatting |

### 1.2 Folder Structure & Enforced Layer Boundaries

Path alias `@/*` maps to `./src/*` (configured in `tsconfig.app.json`, `vite.config.ts`, and `vitest.config.ts`).

```text
.
├── .github/workflows/deploy.yml   # Node 22 CI: npm ci -> npm test -> npm run build -> GitHub Pages
├── public/
│   ├── icons/                     # PWA & iOS Home Screen icons + favicons
│   └── manifest.webmanifest       # Static PWA manifest (synced dynamically by theme store)
├── index.html                     # Viewport, iOS PWA meta tags, theme-color, entry script
├── eslint.config.js               # ESLint 9 flat config + layer boundary rules
├── vite.config.ts / vitest.config.ts
└── src/
    ├── main.tsx                   # React root mount + global.css import
    ├── app/                       # Root application shell & error boundaries
    │   ├── App.tsx                # Auth gate, responsive PC/mobile shell, global shortcuts, modals
    │   └── ErrorBoundary.tsx      # Class error boundary with retry recovery
    ├── domain/                    # PURE TypeScript + Zod only (NO UI, data, worker, or style imports)
    │   ├── errors.ts              # DomainError, MaxDepthExceededError, CycleDetectedError, EntityNotFoundError, ValidationError
    │   ├── models/                # sync.ts, room.ts, entry.ts, attachment.ts, theme.ts
    │   └── tree/                  # depthGuard.ts, materializedPath.ts, roomTree.ts + __tests__/
    ├── data/                      # Persistence, backup/export, sync (NO app, features, ui, or styles imports)
    │   ├── repositories/          # Repository interfaces (types.ts) & DI container (container.ts)
    │   ├── idb/                   # Dexie DB (db.ts) & Idb*Repo.ts implementations + __tests__/
    │   ├── export/                # JSON & Markdown+attachments ZIP export/import (vaultBackup.ts) + __tests__/
    │   └── sync/                  # SyncAdapter contract, GIS OAuth (googleAuth.ts), GoogleDriveSyncAdapter
    ├── components/ui/             # Domain-agnostic UI primitives (NO app, features, or data imports)
    │   └── ConfirmDialog.tsx      # Standard confirmation modal (replaces window.confirm)
    ├── features/                  # Feature-sliced UI, hooks, presets, and Zustand stores
    │   ├── auth/                  # store.ts, components/StartScreen.tsx
    │   ├── rooms/                 # store.ts, components/(RoomSidebar, RoomBreadcrumbs, RoomEditorModal, MoveRoomModal), __tests__/
    │   ├── stream/                # store.ts, components/(MessageStream, StreamFilterBar, CodeBlockView, MediaAttachmentView), __tests__/
    │   ├── composer/              # components/ComposerBar.tsx, hooks/usePasteHandler.ts
    │   ├── search/                # store.ts, components/SearchDrawer.tsx
    │   ├── theme/                 # store.ts, presets.ts, components/(ThemeCustomizer, ThemeWallpaperModal)
    │   └── settings/              # components/VaultSettingsModal.tsx
    ├── workers/                   # Module Web Workers
    │   ├── search.worker.ts       # MiniSearch full-text & tag index worker
    │   └── media.worker.ts        # SHA-256 hashing & OffscreenCanvas WebP thumbnail worker
    ├── styles/                    # Design system tokens & global styles
    │   ├── tokens.css             # Default :root --vault-* CSS variables & prefers-reduced-motion
    │   └── global.css             # Tailwind v4 import, iOS viewport/zoom guards, animations, safe-area classes
    ├── utils/                     # Shared helpers & interaction hooks + __tests__/
    │   ├── id.ts                  # ULID generator
    │   ├── formatters.ts          # formatBytes, parseStandaloneUrl, detectCodeSnippet, parseChecklistLines
    │   ├── contrast.ts            # WCAG 2.1 contrast ratio & grading
    │   ├── clipboard.ts           # Clipboard text/image copy with webview fallback
    │   ├── blobUrlRegistry.ts     # Ref-counted ObjectURL cache with 5s revocation grace period
    │   ├── useSafeTap.ts          # 8px movement threshold anti-misclick pointer hook
    │   ├── useEdgeSwipeBack.ts    # 60fps iOS left-edge swipe-back gesture hook
    │   └── useAnimatedDismiss.ts  # Reduced-motion-aware modal exit animation hook
    └── test/setup.ts              # Vitest setup: fake-indexeddb/auto & @testing-library/jest-dom/vitest
```

**Enforced ESLint Layer Rules (`eslint-plugin-boundaries`):**
- `domain/*` **must not** import from `app`, `features`, `ui`, `data`, `workers`, or `styles`.
- `data/*` **must not** import from `app`, `features`, `ui`, or `styles`.
- `components/ui/*` **must not** import from `app`, `features`, or `data`.

### 1.3 Naming Conventions

- **Components:** `PascalCase.tsx` with named function exports (`export function MessageStream(...)`). Avoid default exports except in config files.
- **Zustand Stores:** Always `src/features/<feature>/store.ts`, exporting `use<Feature>Store` (e.g., `useRoomsStore`, `useStreamStore`, `useSearchStore`, `useThemeStore`, `useAuthStore`).
- **Hooks:** `camelCase.ts` prefixed with `use` (`useSafeTap.ts`, `useEdgeSwipeBack.ts`, `useAnimatedDismiss.ts`, `usePasteHandler.ts`).
- **Domain Models & Zod Schemas:** `src/domain/models/<entity>.ts` exporting `<Entity>Schema`, `type <Entity> = z.infer<typeof <Entity>Schema>`, plus `Create<Entity>InputSchema` and `Update<Entity>InputSchema`.
- **Domain Errors:** Extend `DomainError` in `src/domain/errors.ts` with uppercase snake-case error `code` values (`MAX_DEPTH_EXCEEDED`, `CYCLE_DETECTED`, `NOT_FOUND`, `VALIDATION_ERROR`).
- **Repositories:** Interfaces named `<Entity>Repository` in `src/data/repositories/types.ts`; Dexie implementations named `Idb<Entity>Repository` in `src/data/idb/idb<Entity>Repo.ts`. Always access repositories through `getRepositories()` (never instantiate Dexie repos directly inside React components or stores, except where backup/sync/orphan tools deliberately inspect `db`).
- **Styling Tokens & Classes:**
  - All theme CSS custom properties use `--vault-*` (`--vault-bg`, `--vault-wallpaper-tint`, `--vault-sidebar-bg`, `--vault-surface-elevated`, `--vault-bubble-out`, `--vault-bubble-card`, `--vault-accent`, `--vault-accent-hover`, `--vault-text-primary`, `--vault-text-muted`, `--vault-border`).
  - Global semantic/utility classes use `.vault-*` (`.vault-chrome`, `.vault-interactive`, `.vault-selectable-text`, `.vault-scroll-pane`, `.vault-no-scrollbar`, `.vault-safe-top`, `.vault-safe-bottom`, `.vault-safe-x`, `.vault-wallpaper`, `.vault-modal-*`, `.vault-context-*`).
- **Tests:** Co-locate in `__tests__/<subject>.test.ts` beside the module under test. Use isolated `VaultDatabase` instances with unique random names per test when testing Dexie repositories.
- **LocalStorage Keys:** Prefix with `self_chat_vault_` (`self_chat_vault_mode`, `self_chat_vault_last_sync`, `self_chat_vault_google_client_id`).

---

## 2. Core Data Models & State Flow

### 2.1 Core Data Models (`src/domain/models/`)

All persisted entities except `ThemeConfig` extend `SyncMetadataSchema`:
- `id`: non-empty ULID string (`generateId()`)
- `createdAt`, `updatedAt`: non-negative integer epoch ms
- `deletedAt`: `number | null` (soft-delete tombstone; `null` means active)

1. **`Room` (`room.ts`)**
   - Hierarchy: `parentId: string | null`, `depth: 1 | 2 | 3`, materialized `path: string` (`/${id}` or `${parentPath}/${id}`).
   - Metadata: `name` (trimmed 1–64 chars), `icon` (1–16 chars, default `'💬'`), `description` (0–240 chars), `sortOrder`, `isPinned`, `isArchived`.
   - Styling overrides: optional `wallpaperColor?: string | null`, `wallpaperImage?: string | null` (data URL).
   - **Invariants (`depthGuard.ts`):** Max nesting depth is strictly **3 levels** (`assertCanCreateChild`, `assertCanMoveRoom`). Moving a room checks both cycle prevention (`CycleDetectedError`) and `newDepth + subtreeHeight <= 3` (`MaxDepthExceededError`), updating the moved room and all descendants atomically in a Dexie `rw` transaction. Soft-deleting a room cascades `deletedAt` to all descendant rooms and their active entries.

2. **`Entry` (`entry.ts`)**
   - Core: `roomId`, `type: 'text' | 'code' | 'link' | 'media' | 'checklist'`, `content`, `tags: string[]` (auto-extracted unique lowercase `#hashtags` via `extractTags()`).
   - Rich metadata: `codeMeta?: { language, filename? }`, `linkMeta?: { url, title?, description?, domain? }`, `checklistItems?: Array<{ id, text, done }>`, `attachmentIds: string[]`.
   - Flags & threading: `isPinned`, `isStarred`, `replyToEntryId?: string | null`.
   - In the stream store, `StreamEntry` extends `Entry` with transient `optimisticStatus?: 'saved' | 'pending' | 'failed'`.

3. **`AttachmentMeta` & `BlobRecord` (`attachment.ts`, `db.ts`)**
   - `AttachmentMeta`: `sha256`, `filename`, `mimeType`, `size`, optional `width`/`height`, `hasThumbnail`.
   - Stored in Dexie `blobs` table as `{ id, meta, data: Blob, thumbnail?: Blob }`. Orphaned blobs can be purged via `blobs.purgeOrphaned(referencedIds)`.

4. **`ThemeConfig` & `ThemeTokens` (`theme.ts`, `presets.ts`)**
   - `ThemeConfig`: `id`, `name`, `isDark`, `isBuiltIn`, `tokens` (11 color tokens), optional `wallpaperImage`, `updatedAt`.
   - 4 built-in presets (`whatsapp-dark`, `whatsapp-light`, `midnight-slate`, `paper-minimal`) plus custom theme (`custom-user-theme`) saved in Dexie `themes`; active ID stored under `meta.key = 'activeThemeId'`.

### 2.2 IndexedDB Schema (`src/data/idb/db.ts`)

Database name: `SelfChatVaultDB` (schema `version(1)`):
- `rooms`: `id, parentId, path, depth, isPinned, isArchived, updatedAt, deletedAt`
- `entries`: `id, roomId, type, isStarred, isPinned, createdAt, updatedAt, deletedAt, [roomId+deletedAt+createdAt], [isStarred+deletedAt+createdAt], *tags`
- `blobs`: `id, meta.sha256, meta.mimeType, meta.createdAt, meta.deletedAt`
- `themes`: `id, updatedAt`
- `meta`: `key`

### 2.3 Application State & Data Flow

1. **Bootstrap (`src/app/App.tsx`):**
   - On mount, runs `loadAuth()`, `loadTheme()`, `loadRooms()`, and `hydrateSearch()`.
   - `loadTheme()` merges built-in presets with custom IndexedDB themes, applies all `--vault-*` CSS variables to `document.documentElement.style`, updates `<meta name="theme-color">`, and updates the dynamic PWA manifest blob URL.
   - `loadRooms()` (deduplicated via `loadRoomsPromise`) loads active rooms, seeds a default pinned `📥 Quick Notes` room if none exist, derives `roomsById` and `tree`, and fetches `entryCounts` + `latestEntries`.
   - `hydrateSearch()` loads lightweight `EntryIndexRecord[]` from IndexedDB and sends `{ type: 'HYDRATE', records }` to `search.worker.ts`.

2. **Auth Mode Gate:**
   - `useAuthStore.mode === 'unset'` renders `<StartScreen />` (choose **Continue Local-Only** or **Sign in with Google**).
   - Once set (`'local-only'` or `'google-drive'`), renders the main responsive workspace: split-pane on desktop (`>= 768px`), animated slide-stack (`mobileView: 'rooms' | 'stream'`) with left-edge swipe-back (`useEdgeSwipeBack`) and `visualViewport`-synced keyboard layout on mobile.

3. **Room Selection -> Stream Query Flow:**
   - Selecting a room updates `useRoomsStore.activeRoomId` (resetting `includeDescendants` to `false`).
   - `getActiveQueryRoomIds()` returns `[activeRoomId]` or `[activeRoomId, ...descendantIds]` (via `isDescendantPath`).
   - `useStreamStore.loadStream(queryRoomIds)` queries Dexie (`PAGE_SIZE = 50`, chronological oldest -> newest) with monotonic `streamRequestId` race-condition protection and `mergeStreamResults()` so stale queries are discarded and concurrent optimistic sends are preserved.
   - Scrolling near top (`scrollTop < 240`) triggers `loadOlder(queryRoomIds)` with `beforeCreatedAt`, preserving scroll position via `scrollHeight` delta.

4. **Entry Creation, Editing & Deletion Flow:**
   - `ComposerBar` supports plain text, code mode, image/file uploads, drag-and-drop (`App.tsx` -> `externalFiles`), and clipboard structured paste (`usePasteHandler.ts`: files, VS Code metadata, markdown checklists, standalone URLs, fenced/heuristic code).
   - For media, `blobs.saveFile(file)` persists binary blobs to IndexedDB first, then `sendEntry()` creates the `'media'` entry referencing `attachmentIds`.
   - `useStreamStore.sendEntry()` performs an **optimistic append** (`temp_<ulid>`, `optimisticStatus: 'pending'`), persists via `getRepositories().entries.create()`, updates the search worker (`UPSERT`), and reconciles the entry to `'saved'` (or marks `'failed'` on error).
   - `updateEntry()` and `deleteEntry()` update optimistically with rollback on failure; `deleteEntry()` also removes the entry from `search.worker.ts` (`DELETE`).
   - Entry count changes trigger `useRoomsStore.refreshEntryCounts()` to refresh sidebar badges and latest-message previews.
   - Note: Keep `search.worker.ts` in sync on entry updates as well whenever modifying `updateEntry` or room deletions.

5. **Search & Navigation Flow:**
   - `Cmd/Ctrl + K` or header search icon opens `SearchDrawer`.
   - Queries are debounced (120ms) and sent to `search.worker.ts` scoped to `room`, `descendants`, or `vault`, discarding out-of-order responses via `latestRequestId`.
   - Clicking a result jumps to the room, switches mobile view to `'stream'`, scrolls the virtualizer to the entry, and briefly highlights it.

6. **Media Rendering Flow:**
   - `MediaAttachmentView` loads metadata from `blobs.getBlob()` and acquires a ref-counted ObjectURL from `blobUrlRegistry.acquire(attachmentId)`. On unmount, `blobUrlRegistry.release()` schedules `URL.revokeObjectURL` after a 5s grace period to prevent flickering and memory leaks during virtualized scrolling.

7. **Backup & Sync Flow:**
   - **JSON Export/Import (`vaultBackup.ts`):** Lossless `VaultBackupSchema` v1 backup/merge/replace inside a single Dexie transaction, followed by `loadRooms()` and `hydrateSearch()`.
   - **Markdown ZIP Export:** Reconstructs room folder hierarchy as `.md` files plus `/attachments/*` binaries via `fflate.zipSync`.
   - **Google Drive Sync (`googleDriveSync.ts`):** Pushes/pulls `self-chat-vault-sync.json` inside hidden `appDataFolder` via OAuth2 Bearer token. IndexedDB remains the local source of truth.

---

## 3. Mandatory Quality Rules for Every Future Change

Every change to ChatVault **must** comply with all five rules below.

### 3.1 Handle Loading, Empty, and Error States Cleanly (No Blank Screens or Browser Dialogs)
- **Never** use `window.alert()`, `window.confirm()`, or `window.prompt()`.
  - Use `ConfirmDialog` (`src/components/ui/ConfirmDialog.tsx`) for all destructive or confirmation actions.
  - Use accessible inline error banners, status notices, or toasts for feedback and recoverable errors.
- **Never** leave users on a blank screen or silent failure:
  - Every async view or operation (room loading, stream loading/pagination, attachment fetching, search, import/export, Google Drive sync, modal submission) must explicitly render a meaningful **loading**, **empty**, and **error** state (with a recovery/retry path where applicable).
  - Always surface store errors (`useRoomsStore.error`, `useStreamStore.error`, `useAuthStore.error`) and wrap async event handlers in `try/catch` so rejections never go unhandled.
  - Keep root views and high-risk subtrees (such as `MessageStream`) wrapped in `ErrorBoundary` (`src/app/ErrorBoundary.tsx`).

### 3.2 Escape & Sanitize User-Generated Content to Prevent XSS
- Render user-authored chat text, room names, descriptions, filenames, tags, and checklist items strictly as escaped React text nodes.
- **Never** use `dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`, or `document.write` on raw user input.
  - The sole permitted exception is `CodeBlockView.tsx` rendering output produced by Shiki's `codeToHtml()` (which escapes code tokens into safe `<span>` markup), with a plain `<code>{code}</code>` fallback. Do not pass raw HTML or untrusted markup into it.
- **Validate URLs and protocols** before binding user-provided strings to DOM attributes or styles:
  - Only permit `http:` and `https:` protocols for `<a href>` link cards (block `javascript:`, `vbscript:`, `data:`, etc.).
  - For custom wallpaper images (`wallpaperImage`), allow only validated `data:image/...` or safe blob URLs and escape/quote values safely before passing to CSS `url(...)` so CSS injection is impossible.
- **Validate all external/imported data** (JSON backups, Drive sync payloads, clipboard metadata) through Zod schemas before persisting to IndexedDB or updating state.

### 3.3 Clean Up Event Listeners, Timers, Observers & Subscriptions (No Memory Leaks)
- Every `addEventListener` (`window`, `document`, `window.visualViewport`, `window.matchMedia`) must remove the exact listener in its `useEffect` cleanup function.
- Every `setTimeout`, `setInterval`, and `requestAnimationFrame` must store its handle in a ref or local variable and clear/cancel it on unmount or re-run.
- Every `ResizeObserver`, `IntersectionObserver`, or `MutationObserver` must call `.disconnect()` on cleanup.
- Every async effect must guard `setState` with an `active` / `cancelled` flag (or `AbortController`) so unmounted components never update state.
- Every `URL.createObjectURL(...)` call must have a deterministic `URL.revokeObjectURL(...)` path:
  - Use `blobUrlRegistry.acquire()` / `blobUrlRegistry.release()` for persisted vault attachments in virtualized lists.
  - Revoke temporary preview URLs, download URLs, and dynamic manifest blob URLs on replacement or unmount.
- Keep Web Workers (`search.worker.ts`, `media.worker.ts`) as managed singletons or explicitly terminate them when no longer needed; never spawn new workers per render.

### 3.4 Preserve Existing Working Features & UX Ergonomics
- Do **not** remove, break, or silently alter existing working features unless explicitly asked by the user. Preserve:
  - 3-level room nesting (`Level 1 -> Level 2 -> Level 3`), cycle/depth guards, materialized paths, move validation, pin/archive, and cascade soft-delete.
  - Virtualized stream (`@tanstack/react-virtual`), scroll anchoring on initial load / prepend / append, stream filters, and "View All Descendants" toggle.
  - Structured paste detection, drag-and-drop file upload, lazy Shiki syntax highlighting, interactive checklists, link cards with editable titles, and ref-counted media previews.
  - Off-main-thread MiniSearch (`Cmd/Ctrl + K`, room / descendants / vault scopes) and jump-to-entry highlighting.
  - Built-in & custom themes with WCAG contrast checks, per-room and global wallpapers, JSON & Markdown ZIP backup/restore, orphaned blob cleanup, and optional Google Drive `appDataFolder` sync.
  - Mobile & PWA ergonomics: `44px` minimum touch targets, `16px` input font-size iOS anti-zoom rule, `visualViewport` keyboard alignment, safe-area inset classes, `useSafeTap` 8px scroll threshold, `useEdgeSwipeBack`, `.vault-chrome` / `.vault-selectable-text` selection rules, and `prefers-reduced-motion` support.
- Respect all `eslint-plugin-boundaries` layer rules (`domain` pure, `data` UI-free, `components/ui` domain-agnostic).

### 3.5 Mandatory Pre-Completion Verification Commands
Before considering **any** code change finished, run and ensure all checks pass with zero errors:

```bash
npm run lint    # ESLint (TypeScript rules, React Hooks rules, and architectural layer boundaries)
npm run build   # TypeScript type-check (`tsc -b`) + Vite production & PWA service worker build
npm test        # Vitest unit, store, repository, and backup/export test suite
```

*(Optionally run `npm run format` if formatting drifts.)* Do not declare a task complete if any lint rule, TypeScript check, build step, or test fails.
