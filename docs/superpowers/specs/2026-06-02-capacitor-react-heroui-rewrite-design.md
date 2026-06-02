---
name: 2026-06-02-capacitor-react-heroui-rewrite-design
description: Rewrite the inventory scanner app from React Native + Expo + Gluestack UI to Capacitor + React + HeroUI, targeting Web PWA + Android, with Web PWA built locally and Android built in GitHub Actions
metadata:
  type: project
---

# Capacitor + React + HeroUI Rewrite

## Context

The existing app (`express-luck-inventory-count-app-react-native-test-public`) is a React Native + Expo + Gluestack UI app that runs on Android and iOS, and exports a web build for GitHub Pages. The user wants a clean rewrite of the same business functionality using a different stack:

- **Capacitor 7** as the native shell (Android only — no iOS)
- **React 19 + Vite 6 + TypeScript 5** as the web app foundation
- **HeroUI 2** as the component library (Tailwind CSS v4 underneath)
- **Bun** as the package manager / script runner
- **Targets:** Web PWA + Android. Web PWA built locally. Android built in GitHub Actions only.

The original app's three sections — Recording Profile (via two QR codes), Work (scan/type package, mark intact, adjust quantity, submit), and Offline Queue — must continue to work the same way. The request/response payload, the storage shape, the bearer-token header, and the `x-ms-client-tracking-id` UUID v4 header are all preserved.

## Goals

1. Ship a web PWA that can be installed to the Android home screen, works offline (service worker), and queues failed POST submissions for automatic retry.
2. Ship a Capacitor Android APK that uses the same web bundle.
3. Keep the web build runnable locally with a single `bun run build`; keep Android build CI-only.
4. Preserve the on-the-wire payload and storage keys so external systems keep working.

## Non-Goals

- iOS target.
- Release / signed APK build (debug only, matching the original).
- Real branding / custom icons (placeholder icons only).
- E2E browser tests.
- Internationalization.
- Push notifications.
- Server-side code.

## Stack

### Runtime
- `react` 19, `react-dom` 19
- `@heroui/react` 2.x — UI components
- `tailwindcss` 4.x + `@tailwindcss/vite` — required by HeroUI
- `react-router-dom` 7.x — routing
- `html5-qrcode` — QR and 1D/2D barcode scanning in the WebView
- `framer-motion` 11.x — HeroUI peer dep

### Build / Tooling
- `vite` 6.x — bundler / dev server
- `@vitejs/plugin-react` 4.x
- `vite-plugin-pwa` 1.x — PWA + Workbox (uses `injectManifest` mode)
- `workbox-background-sync` 7.x — Background Sync queue
- `workbox-precaching` 7.x — precache + manifest
- `workbox-routing` 7.x — runtime route registration
- `typescript` 5.x, `@types/react`, `@types/react-dom`

### Native shell
- `@capacitor/cli` 7.x
- `@capacitor/core` 7.x
- `@capacitor/android` 7.x

### Test
- `vitest` 2.x
- `@testing-library/react` 16.x
- `@testing-library/jest-dom` 6.x
- `jsdom` — for component tests

### Versioning
- Capacitor packages pinned to exact versions (no `^`).

## Project Layout

```
.
├── android/                          # Capacitor-generated, committed after first `cap add android`
├── dist/                             # Vite build output (web PWA + Capacitor webDir)
├── public/
│   ├── pwa-192.png                   # placeholder icon
│   ├── pwa-512.png
│   ├── pwa-512-maskable.png
│   └── favicon.svg
├── src/
│   ├── main.tsx                      # entry: ReactDOM + HeroUIProvider + Router
│   ├── App.tsx                       # shell: NavBar + <Outlet />
│   ├── pages/
│   │   ├── HomePage.tsx              # Profile + Work
│   │   └── QueuePage.tsx             # Offline queue + Sync button
│   ├── components/
│   │   ├── ProfileSection.tsx
│   │   ├── WorkSection.tsx
│   │   ├── ScanModal.tsx             # html5-qrcode camera
│   │   ├── PasteJsonCard.tsx
│   │   ├── NavBar.tsx                # bottom tab bar
│   │   ├── CodeBlock.tsx
│   │   └── ErrorBoundary.tsx
│   ├── hooks/
│   │   ├── useProfile.ts
│   │   ├── useOutbox.ts
│   │   └── useScanner.ts
│   ├── lib/
│   │   ├── storage.ts                # localStorage wrappers
│   │   ├── api.ts                    # submit() helper
│   │   ├── parse.ts                  # parseQr, parseRecordingInfo
│   │   ├── uuid.ts                   # uuidv4
│   │   └── pwa.ts                    # SW registration helper
│   ├── sw.ts                         # custom Workbox service worker
│   ├── types.ts                      # Profile, RecordingInfo, OutboxItem
│   └── styles/
│       └── globals.css               # Tailwind v4 + HeroUI plugin imports
├── index.html
├── vite.config.ts
├── capacitor.config.ts
├── tailwind.config.ts
├── postcss.config.js
├── package.json
├── tsconfig.json
├── bun.lock
└── .github/workflows/
    ├── web.yml                       # PWA build + GitHub Pages deploy
    └── android-apk.yml               # PWA build + cap sync + assembleDebug
```

### Boundary rules
- `lib/` is framework-agnostic (no React imports) — easy to test, reusable.
- `hooks/` are the only place React state lives for app data.
- `pages/` and `components/` are pure presentation, no direct `fetch` or `localStorage` calls.
- All storage access goes through `lib/storage.ts`.
- All POST submission goes through the service worker's POST route handler (in `src/sw.ts`).

## Data Model

```ts
// src/types.ts
export type RecordingInfo = {
  orderNo: string;
  recordingNo: number;
  locationCode: string;
};

export type Profile = RecordingInfo & {
  apiEndpoint: string;
  bearerToken: string | null;
};

// No OutboxItem type in the React layer. The pending-submissions queue lives
// entirely in Workbox's IndexedDB store and is queried by postMessage to the SW.
```

Storage keys:
- `inventory_profile` — JSON `Profile`
- ~~`inventory_outbox`~~ — removed. The Workbox queue (`workbox-background-sync` queue named `inventory-submissions`) is the single source of truth for pending submissions. The React layer never persists a copy.

## Storage

`localStorage` is the storage layer:
- Synchronous reads/writes (no async needed)
- Same domain in browser and Capacitor Android WebView
- Wrapped by `src/lib/storage.ts` with typed getters/setters
- `try/catch` around writes to handle quota errors

The Workbox Background Sync queue itself uses **IndexedDB** internally (managed by Workbox), not localStorage. This is an implementation detail of Workbox — the React layer only sees a queue length and listens for sync events.

## Routing

`react-router-dom` v7 with `BrowserRouter`:

```tsx
<HeroUIProvider>
  <BrowserRouter basename={import.meta.env.BASE_URL}>
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<HomePage />} />
        <Route path="queue" element={<QueuePage />} />
      </Route>
    </Routes>
  </BrowserRouter>
</HeroUIProvider>
```

`Shell` renders a sticky bottom `NavBar` (HeroUI `Tabs`) with two tabs — Home, Queue — and an `<Outlet />` above.

`basename` is set from Vite's `base` config so GitHub Pages subpath works (e.g. `/express-luck-inventory-count-app-capacitor-test-public/`).

## PWA Configuration

`vite-plugin-pwa` in `injectManifest` mode (custom SW source `src/sw.ts`):

```ts
VitePWA({
  registerType: 'autoUpdate',
  strategies: 'injectManifest',
  srcDir: 'src',
  filename: 'sw.ts',
  injectManifest: {
    globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
  },
  manifest: {
    name: 'Express Luck Inventory',
    short_name: 'InvScanner',
    start_url: '/<repo-name>/',
    display: 'standalone',
    background_color: '#ffffff',
    theme_color: '#0ea5e9',
    icons: [
      { src: '/pwa-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/pwa-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/pwa-512-maskable.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  devOptions: {
    enabled: false,  // disable SW in dev to avoid stale caches
  },
})
```

## Service Worker (`src/sw.ts`)

```ts
import { precacheAndRoute } from 'workbox-precaching';
import { Queue } from 'workbox-background-sync';
import { registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope;

precacheAndRoute(self.__WB_MANIFEST);

const queue = new Queue('inventory-submissions', {
  maxRetentionTime: 7 * 24 * 60,  // 7 days, in minutes
  onSync: async ({ queue }) => {
    let entry;
    while ((entry = await queue.shiftRequest())) {
      try {
        await fetch(entry.request.clone());
      } catch (err) {
        await queue.unshiftRequest(entry);
        throw err;
      }
    }
  },
});

registerRoute(
  ({ request }) => request.method === 'POST',
  async ({ event, request }) => {
    let response;
    try {
      response = await fetch(request.clone());
    } catch (err) {
      await queue.pushRequest({ request });
      return new Response(JSON.stringify({ queued: true, reason: 'network' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    if (response.status >= 500) {
      await queue.pushRequest({ request });
      return new Response(JSON.stringify({ queued: true, reason: '5xx' }), {
        status: 202,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    return response;
  },
  'POST'
);
```

### Feature detection
React layer checks `'serviceWorker' in navigator && 'SyncManager' in window)` before registering the SW. If unavailable (older browsers, some WebViews), the SW is not registered and the "Sync now" button falls back to a plain `fetch` retry loop (mirroring the original behavior).

## POST Submission (`src/lib/api.ts`)

The POST always goes through the service worker (when registered). The SW either passes the real server response through (2xx / 4xx) or returns a synthetic 202 with `{ queued: true, reason }` for network/5xx failures.

```ts
export type SubmitResult =
  | { kind: 'sent'; status: number; body: string }
  | { kind: 'queued'; reason: 'network' | '5xx' };

export async function submit(
  url: string,
  payload: Record<string, unknown>,
  bearerToken: string | null
): Promise<SubmitResult> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    'x-ms-client-tracking-id': uuidv4(),
  };
  if (bearerToken) headers.Authorization = `Bearer ${bearerToken}`;

  const resp = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  // SW-handled queueing: status 202 + { queued: true } body means the SW caught
  // a network error or 5xx and pushed the request into the Background Sync queue.
  if (resp.status === 202) {
    let parsed: { queued?: boolean; reason?: 'network' | '5xx' } = {};
    try { parsed = await resp.json(); } catch { /* not JSON */ }
    if (parsed.queued) {
      return { kind: 'queued', reason: parsed.reason ?? 'network' };
    }
  }

  const body = await resp.text();
  return { kind: 'sent', status: resp.status, body };
}
```

When the SW is not registered (older browsers / some WebViews), the `fetch` is a direct network call. Network errors will throw, so `submit()` wraps the call in a try/catch that returns `{ kind: 'queued', reason: 'network' }` in that case (one extra branch in the code, not shown above for brevity).

## QR / Barcode Scanning

`html5-qrcode` is the only camera library.

### `src/hooks/useScanner.ts`
- `useRef<Html5Qrcode>` for the singleton instance
- `start(mode, onText)` initializes html5-qrcode with the right format list (QR vs all barcodes)
- `stop()` tears down the instance
- Cleans up on unmount
- `onText` returns `true` if the consumer wants to close the modal after a successful scan, `false` to keep scanning

### `src/components/ScanModal.tsx`
- HeroUI `Modal` containing a `<div id="scanner-region" />`
- Uses a `ref` callback to ensure the DOM element is mounted before `start()` runs
- HeroUI `Select` for camera (front/back via `facingMode`)
- Close button calls `stop()` then `onClose()`
- If `getUserMedia` fails or is denied: HeroUI `Alert` with "Use the JSON paste box instead" + a button to close the modal

### Android permissions
The Capacitor-generated `AndroidManifest.xml` will already include `<uses-permission android:name="android.permission.CAMERA" />` and `<uses-feature android:name="android.hardware.camera" android:required="false" />`. The build will verify these are present and will not strip them via Gradle shrinker config.

## Components

### `ProfileSection`
- Renders two `Badge`s for "API Endpoint: ready/missing" and "Recording Info: ready/missing"
- Two buttons: "Scan QR" (opens `ScanModal` in `qr` mode) and "Reset" (clears both scanned values)
- "Paste JSON instead" `Textarea` + "Detect" button
- Optional "Bearer Token" `Input` (type=password)
- "Save Profile" button (disabled until both scans are ready)
- "Clear Saved Profile" button
- "Current Profile" `CodeBlock` (JSON pretty-printed)

### `WorkSection`
- Package number `Input` + "Scan" button (opens `ScanModal` in `barcode` mode)
- "Package intact" `Switch`
- Quantity stepper (HeroUI `Button` group with `−` and `+`, `Input` showing current value, disabled when intact=true)
- "Submit" button → calls `lib/api/submit`
- Result `CodeBlock` (POST URL, payload, response status, body)

### `QueuePage`
- HeroUI `Card` with "Pending submissions: N" — `N` is queried from the SW via `navigator.serviceWorker.controller.postMessage({ type: 'queue-size' })` on mount and after every replay/clear.
- "Sync now" button: posts `{ type: 'replay-queue' }` to the SW. The SW listens for this message and calls `queue.replayRequests()`. If SW is unavailable, the button is disabled and a tooltip says "Sync requires a service worker".
- "Clear queue" button: posts `{ type: 'clear-queue' }` to the SW which calls `queue._queueNames` registration deletion. If SW is unavailable, the button is hidden.

### `NavBar`
- HeroUI `Tabs` with two `Tab` items: Home, Queue
- Sticky to bottom; safe-area-inset padding

## State Management

Plain React `useState` + custom hooks. No Redux / Zustand.

- `useProfile()` — `{ profile, scannedApi, scannedInfo, setScannedApi, setScannedInfo, save, clear, loading }`
- `useOutbox()` — `{ length, replay, clearLocal }` (queries the Workbox queue via SW postMessage; never persists anything itself)
- `useScanner()` — `{ start, stop, running, error }`

## Error Handling

| Surface | Failure | Handling |
|---|---|---|
| Camera permission denied | `getUserMedia` rejects | HeroUI `Alert` in `ScanModal`, suggest JSON paste box |
| `getUserMedia` not supported | rare | Fall back to "paste JSON" CTA inline |
| POST network error | `fetch` throws | Workbox queues; `submit()` returns `{ kind: 'queued' }`; UI toasts |
| POST 5xx | server returns 500+ | Workbox queues; UI toasts |
| POST 4xx | server returns 4xx | SW passes through; UI shows real status + body |
| Repeated 4xx in queue | entry sits | Workbox removes after 7 days maxRetentionTime |
| localStorage quota | `setItem` throws | Toast "Storage full, can't save profile"; do not crash |
| HeroUI render error | exception | `ErrorBoundary` shows "Something went wrong" + Reload |
| Vite build | TS errors | `bun run build` runs `tsc -b` first; CI fails fast |

## Testing

Light. Mirrors the original (which had no tests).

- **Unit (Vitest):** `lib/parse.ts`, `lib/storage.ts`, `lib/uuid.ts`, `lib/api.ts`
- **Component (Vitest + @testing-library/react + jsdom):** `ProfileSection` save flow, `ScanModal` open/close, `QueuePage` sync button
- **No E2E** (no Playwright) — too flaky with SW + camera in CI
- **CI:** `bun run typecheck && bun run build && bun test` runs in the `web.yml` `web-build` job so a broken PR cannot deploy

## Capacitor

```ts
// capacitor.config.ts
import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.expressluck.inventory',
  appName: 'Express Luck Inventory',
  webDir: 'dist',
  android: {
    allowMixedContent: false,
    captureInput: true,
  },
};

export default config;
```

## Build Scripts

```json
{
  "scripts": {
    "dev": "vite",
    "build": "tsc -b && vite build",
    "preview": "vite preview",
    "typecheck": "tsc -b --noEmit",
    "test": "vitest run",
    "test:watch": "vitest",
    "cap:add:android": "bun run build && bunx cap add android",
    "cap:sync:android": "bun run build && bunx cap sync android"
  }
}
```

**No local `android` script.** Android build is CI-only.

## GitHub Actions

### `web.yml`
- Triggers: `push` to any branch, `workflow_dispatch`
- `web-build` job: checkout → `oven-sh/setup-bun@v1` (1.3.13) → `bun install` → `bun run typecheck` → `bun run test` → `bun run build` → upload `dist/` artifact
- `web-deploy` job: only on `main` push; uses `actions/deploy-pages@v4` (matches current Pages setup)

### `android-apk.yml`
- Triggers: `push` to any branch, `workflow_dispatch`
- `android` job: checkout → `oven-sh/setup-bun@v1` → `actions/setup-java@v4` (Temurin 17) → `android-actions/setup-android@v3` → `bun install` → `bun run build` → `bunx cap add android || true` → `bunx cap sync android` → `cd android && ./gradlew assembleDebug` → upload `app-debug.apk` artifact

**Bun cache** in both workflows:
```yaml
- uses: actions/cache@v4
  with:
    path: |
      ~/.bun/install/cache
      ~/.bun/cache
    key: ${{ runner.os }}-bun-${{ hashFiles('bun.lock') }}
    restore-keys: |
      ${{ runner.os }}-bun-
```

**Gradle cache** in `android-apk.yml`:
```yaml
- uses: actions/cache@v4
  with:
    path: |
      ~/.gradle/caches
      ~/.gradle/wrapper
    key: ${{ runner.os }}-gradle-${{ hashFiles('bun.lock', 'package.json', 'capacitor.config.ts') }}
    restore-keys: |
      ${{ runner.os }}-gradle-
```

## Asset Migration

The original `assets/icon.png`, `assets/adaptive-icon.png`, `assets/splash-icon.png`, `assets/favicon.png` are not reused — they're PNGs that may not be appropriate for the PWA. We will:

- Generate three placeholder PNGs (192, 512, 512-maskable) using a one-off `bunx` script (`node -e` inline) at setup time, with a sky-blue (#0ea5e9) background and a white "I" letter.
- Generate `favicon.svg` similarly.
- Note in the README that real branding assets should replace these.

## What We're Replacing in the Repo

Delete from the original:
- `App.tsx` (replaced by `src/`)
- `index.ts` (Expo entry, no longer needed)
- `app.json`, `app.config.ts` (replaced by `vite.config.ts` + `capacitor.config.ts`)
- `assets/` (replaced by `public/`)
- `.github/workflows/android-apk.yml` (Expo workflow, replaced by new Capacitor version)
- `.github/workflows/android-apk-release.yml` (out of scope per Non-Goals)
- All Expo/React Native / Gluestack UI / AsyncStorage dependencies from `package.json`

Preserve:
- `README.md` (rewritten with the new stack and run instructions)
- `.gitignore` (extended to also ignore `dist/`, `android/build/`, `android/app/build/`, `android/.gradle/`, `android/local.properties`, `android/captures/`, `android/.idea/`, `.capacitor/`)
- `docs/superpowers/` (this new spec lands here)
- `bun.lock` (regenerated)

## Open Questions

None at design time. Implementation may surface questions, but the design is complete enough to write a plan against.

## Out of Scope (Explicit Recap)

- iOS / iPadOS target.
- Release / signed APK build.
- Custom branding / real icons.
- E2E browser tests.
- i18n.
- Push notifications.
- Server-side code.
- App store metadata.
- Capacitor community plugins (StatusBar, SplashScreen, etc.) — the defaults are fine.
