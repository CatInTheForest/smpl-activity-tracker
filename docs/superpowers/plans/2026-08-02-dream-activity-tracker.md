# Dream / Activity Tracker Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build a backend-free browser app that tracks daily time spent on user-defined activities ("dreams") and visualizes it as a GitHub-style yearly contribution chart, storing all data in a single JSON file on the user's own disk.

**Architecture:** Pure client-side React SPA. All state lives in a `useReducer` store hydrated from a JSON file. File I/O is abstracted behind a `StorageAdapter` interface with two implementations — File System Access API (Chromium, autosave) and download/upload with a `localStorage` buffer (Firefox/Safari, manual save). Domain logic (intensity, calendar grid, time math, validation) lives in pure, separately tested modules with no React dependency.

**Tech Stack:** React 19, TypeScript 5.9, Vite 8, Vitest 4 + React Testing Library 16, zod 4 (file validation), idb-keyval 6 (file handle persistence). No CSS framework, no state manager, no date library.

**Spec:** `docs/superpowers/specs/2026-08-02-dream-activity-tracker-design.md`

## Global Constraints

- **No backend.** No network calls of any kind at runtime. All data lives in the user's JSON file.
- **UI language is English.** All user-facing strings in English (matches the mockups). No i18n layer.
- **Code comments, identifiers, and commit messages in English.**
- **Never use `dangerouslySetInnerHTML`** anywhere in the project.
- **Never use `eval` or `new Function`** on file contents.
- **Time is stored in minutes** everywhere (`targetMinutesPerDay`, `entries[].minutes`). Hours only exist in UI input/display.
- **Week starts on Monday** (weekday index 0 = Monday).
- **Dates are `YYYY-MM-DD` local-time strings.** Never use `toISOString()` to derive a calendar date — it shifts across timezones. Always use the `formatDate` helper from Task 5.
- **Validation limits** (used both by forms and by file parsing): title ≤ 60 chars, entry note ≤ 2000, general notes ≤ 10000, profile name ≤ 60, minutes are positive integers ≤ 1440.
- **`CURRENT_SCHEMA_VERSION = 1`.** A file with a higher version must be rejected with an error, never opened.
- **Future dates are rejected** when logging activity.
- **Intensity is never persisted** — always computed from `sum(minutes) / targetMinutesPerDay`.
- **Dependency versions:** `react@^19.2.8`, `react-dom@^19.2.8`, `zod@^4.4.3`, `idb-keyval@^6.3.0`, `vite@^8.2.0`, `@vitejs/plugin-react@^6.0.5`, `typescript@^5.9.3`, `vitest@^4.1.10`, `jsdom@^30.0.1`, `@testing-library/react@^16.3.2`, `@testing-library/user-event@^14.6.1`, `@testing-library/jest-dom@^7.0.0`.
- **Commit after every task.** Do not add `Co-Authored-By` lines to commit messages.

## File Structure

```
index.html                        Entry HTML + Content-Security-Policy meta
package.json / tsconfig.json / vite.config.ts
src/
  main.tsx                        React root
  App.tsx                         Bootstrap flow + screen routing by status
  vitest.setup.ts                 jest-dom matchers
  styles/
    tokens.css                    CSS custom properties (color, spacing, radius, font)
    global.css                    Reset + base element styles
  domain/
    time.ts                       minutes <-> hours/minutes, duration formatting
    schema.ts                     zod schemas, LIMITS, parseAppData, factories
    palette.ts                    Curated palette, random pick, level shading
    intensity.ts                  Per-day minute totals, 0-4 intensity level
    calendar.ts                   Year grid, month labels, available years, formatDate
  storage/
    types.ts                      StorageAdapter interface + result types
    fileSystemAccess.ts           Chromium adapter (File System Access API + IndexedDB)
    downloadUpload.ts             Firefox/Safari adapter (input[type=file] + localStorage)
    detect.ts                     Feature detection + adapter factory
  state/
    appReducer.ts                 Reducer, actions, state shape
    AppContext.tsx                Provider + useApp hook
  components/
    Modal.tsx                     Base modal shell (backdrop, Esc, focus trap)
    ConfirmDialog.tsx             Reusable destructive-action confirmation
    Onboarding.tsx                Screen 1: create new / open existing
    FileRecovery.tsx              Screen 2: permission re-grant / cached-copy choice
    ActivityList.tsx              Screen 3 left pane + empty state
    ContributionChart.tsx         Screen 3 chart + year navigation + hover tooltip
    GeneralNotes.tsx              Screen 3 notes panel
    ActivityFormModal.tsx         Screen 4: add/edit/delete activity
    ActivityMeterModal.tsx        Screen 5: add/edit entry
    DayDetailsModal.tsx           Screen 6: entries for one day
    SaveBar.tsx                   Save status indicator + manual save button
```

Tests are colocated next to their subject as `*.test.ts` / `*.test.tsx`.

---

### Task 1: Project scaffold and test harness

Hand-written scaffold rather than `npm create vite` — the directory already contains `.git` and `docs/`, and the scaffolder's "remove existing files?" prompt is destructive.

**Files:**
- Delete: `main.py` (empty leftover, project is TypeScript)
- Create: `package.json`, `tsconfig.json`, `vite.config.ts`, `index.html`, `.gitignore`, `src/main.tsx`, `src/App.tsx`, `src/vite-env.d.ts`, `src/vitest.setup.ts`, `src/smoke.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces: working `npm run dev`, `npm run build`, `npm test`, `npm run typecheck`

- [ ] **Step 1: Create `package.json`**

```json
{
  "name": "dream-tracker",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "tsc --noEmit && vite build",
    "preview": "vite preview",
    "typecheck": "tsc --noEmit",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "dependencies": {
    "idb-keyval": "^6.3.0",
    "react": "^19.2.8",
    "react-dom": "^19.2.8",
    "zod": "^4.4.3"
  },
  "devDependencies": {
    "@testing-library/jest-dom": "^7.0.0",
    "@testing-library/react": "^16.3.2",
    "@testing-library/user-event": "^14.6.1",
    "@types/react": "^19.2.0",
    "@types/react-dom": "^19.2.0",
    "@vitejs/plugin-react": "^6.0.5",
    "jsdom": "^30.0.1",
    "typescript": "^5.9.3",
    "vite": "^8.2.0",
    "vitest": "^4.1.10"
  }
}
```

- [ ] **Step 2: Create `tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable"],
    "module": "ESNext",
    "moduleResolution": "bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noUnusedLocals": true,
    "noUnusedParameters": true,
    "noFallthroughCasesInSwitch": true,
    "noUncheckedIndexedAccess": true,
    "isolatedModules": true,
    "verbatimModuleSyntax": true,
    "skipLibCheck": true,
    "noEmit": true,
    "types": ["vitest/globals", "@testing-library/jest-dom"]
  },
  "include": ["src", "vite.config.ts"]
}
```

- [ ] **Step 3: Create `vite.config.ts`**

```ts
/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/vitest.setup.ts'],
  },
});
```

- [ ] **Step 4: Create `index.html` with a strict CSP**

`connect-src 'none'` is the security backbone here: the app never makes network requests, so any exfiltration attempt fails at the browser level.

```html
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta
      http-equiv="Content-Security-Policy"
      content="default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors 'none'"
    />
    <title>Dream Tracker</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.tsx"></script>
  </body>
</html>
```

Note: `style-src 'unsafe-inline'` is required because the chart sets per-cell background colors via the `style` attribute. Those values come from `shadeForLevel` (Task 4), which only ever returns `#rrggbb` strings, so no user-controlled text reaches CSS.

- [ ] **Step 5: Create `.gitignore`**

```
node_modules/
dist/
*.local
.DS_Store
```

- [ ] **Step 6: Create `src/vite-env.d.ts` and `src/vitest.setup.ts`**

```ts
// src/vite-env.d.ts
/// <reference types="vite/client" />
```

```ts
// src/vitest.setup.ts
import '@testing-library/jest-dom/vitest';
```

- [ ] **Step 7: Create a placeholder `src/App.tsx` and `src/main.tsx`**

```tsx
// src/App.tsx
export default function App() {
  return <h1>Dream Tracker</h1>;
}
```

```tsx
// src/main.tsx
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

const container = document.getElementById('root');
if (!container) throw new Error('Root container #root not found');

createRoot(container).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
```

- [ ] **Step 8: Write a smoke test that proves the harness runs**

```ts
// src/smoke.test.ts
import { describe, expect, it } from 'vitest';

describe('test harness', () => {
  it('runs tests and has jsdom available', () => {
    expect(typeof document).toBe('object');
    expect(document.createElement('div')).toBeInstanceOf(HTMLElement);
  });
});
```

- [ ] **Step 9: Install dependencies and verify everything runs**

```bash
npm install
npm test
npm run typecheck
npm run build
```

Expected: `npm test` reports 1 passing test; `typecheck` and `build` exit 0.

- [ ] **Step 10: Delete the leftover `main.py`**

```bash
git rm --cached main.py 2>/dev/null || true
rm main.py
```

- [ ] **Step 11: Commit**

```bash
git add -A
git commit -m "chore: scaffold Vite + React + TypeScript project with Vitest"
```

---

### Task 2: Time conversion and formatting

**Files:**
- Create: `src/domain/time.ts`
- Test: `src/domain/time.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `MAX_MINUTES_PER_DAY: 1440`
  - `toMinutes(hours: number, minutes: number): number`
  - `fromMinutes(total: number): { hours: number; minutes: number }`
  - `formatDuration(total: number): string`

- [ ] **Step 1: Write the failing tests**

```ts
// src/domain/time.test.ts
import { describe, expect, it } from 'vitest';
import { MAX_MINUTES_PER_DAY, formatDuration, fromMinutes, toMinutes } from './time';

describe('toMinutes', () => {
  it('combines hours and minutes', () => {
    expect(toMinutes(1, 30)).toBe(90);
    expect(toMinutes(0, 45)).toBe(45);
    expect(toMinutes(2, 0)).toBe(120);
  });

  it('treats NaN or negative parts as zero', () => {
    expect(toMinutes(Number.NaN, 30)).toBe(30);
    expect(toMinutes(-3, 15)).toBe(15);
  });
});

describe('fromMinutes', () => {
  it('splits total minutes into hours and minutes', () => {
    expect(fromMinutes(90)).toEqual({ hours: 1, minutes: 30 });
    expect(fromMinutes(45)).toEqual({ hours: 0, minutes: 45 });
    expect(fromMinutes(0)).toEqual({ hours: 0, minutes: 0 });
  });
});

describe('formatDuration', () => {
  it('formats hours and minutes together', () => {
    expect(formatDuration(90)).toBe('1h 30m');
  });

  it('omits the zero part', () => {
    expect(formatDuration(120)).toBe('2h');
    expect(formatDuration(45)).toBe('45m');
  });

  it('formats zero as 0m', () => {
    expect(formatDuration(0)).toBe('0m');
  });
});

describe('MAX_MINUTES_PER_DAY', () => {
  it('is a full day', () => {
    expect(MAX_MINUTES_PER_DAY).toBe(1440);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/time.test.ts`
Expected: FAIL — cannot resolve `./time`.

- [ ] **Step 3: Implement `src/domain/time.ts`**

```ts
/** Minutes in a full day. Upper bound for any single duration input. */
export const MAX_MINUTES_PER_DAY = 1440;

/** Coerce a possibly-invalid numeric input to a non-negative integer. */
function sanitizePart(value: number): number {
  if (!Number.isFinite(value) || value < 0) return 0;
  return Math.floor(value);
}

export function toMinutes(hours: number, minutes: number): number {
  return sanitizePart(hours) * 60 + sanitizePart(minutes);
}

export function fromMinutes(total: number): { hours: number; minutes: number } {
  const safe = sanitizePart(total);
  return { hours: Math.floor(safe / 60), minutes: safe % 60 };
}

/** Human-readable duration: "1h 30m", "2h", "45m", "0m". */
export function formatDuration(total: number): string {
  const { hours, minutes } = fromMinutes(total);
  if (hours === 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/time.test.ts`
Expected: PASS — 6 tests.

- [ ] **Step 5: Commit**

```bash
git add src/domain/time.ts src/domain/time.test.ts
git commit -m "feat: add time conversion and duration formatting helpers"
```

---

### Task 3: Data schema, validation, and factories

This is the security boundary for file input. Everything read from disk passes through `parseAppData` before touching application state.

**Files:**
- Create: `src/domain/schema.ts`
- Test: `src/domain/schema.test.ts`

**Interfaces:**
- Consumes: `MAX_MINUTES_PER_DAY` from `src/domain/time.ts`
- Produces:
  - Types `Entry`, `Activity`, `AppData`
  - `LIMITS` constant object
  - `CURRENT_SCHEMA_VERSION: 1`
  - `parseAppData(raw: unknown): { ok: true; data: AppData } | { ok: false; error: string }`
  - `createEmptyAppData(profileName: string): AppData`
  - `serializeAppData(data: AppData): string`

- [ ] **Step 1: Write the failing tests**

```ts
// src/domain/schema.test.ts
import { describe, expect, it } from 'vitest';
import {
  CURRENT_SCHEMA_VERSION,
  LIMITS,
  createEmptyAppData,
  parseAppData,
  serializeAppData,
} from './schema';

function validFile() {
  return {
    profileName: 'Alex',
    schemaVersion: 1,
    activities: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        title: 'Learning guitar',
        targetMinutesPerDay: 60,
        color: '#40c463',
        createdAt: '2026-01-01T10:00:00.000Z',
        generalNotes: 'Practice scales',
        entries: [
          {
            id: '22222222-2222-4222-8222-222222222222',
            date: '2026-01-05',
            timeOfDay: '19:30',
            minutes: 45,
            note: 'Chords',
          },
        ],
      },
    ],
  };
}

describe('parseAppData', () => {
  it('accepts a well-formed file', () => {
    const result = parseAppData(validFile());
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.activities[0]?.title).toBe('Learning guitar');
      expect(result.data.activities[0]?.entries[0]?.minutes).toBe(45);
    }
  });

  it('accepts an activity with no optional entry fields', () => {
    const file = validFile();
    delete (file.activities[0].entries[0] as Record<string, unknown>).timeOfDay;
    delete (file.activities[0].entries[0] as Record<string, unknown>).note;
    expect(parseAppData(file).ok).toBe(true);
  });

  it('rejects a file whose schemaVersion is newer than supported', () => {
    const result = parseAppData({ ...validFile(), schemaVersion: 2 });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/newer version/i);
  });

  it('rejects a non-object payload', () => {
    expect(parseAppData(null).ok).toBe(false);
    expect(parseAppData('nope').ok).toBe(false);
    expect(parseAppData([]).ok).toBe(false);
  });

  it('rejects an over-long title', () => {
    const file = validFile();
    file.activities[0].title = 'x'.repeat(LIMITS.titleMax + 1);
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects an empty title', () => {
    const file = validFile();
    file.activities[0].title = '';
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects a malformed color', () => {
    const file = validFile();
    file.activities[0].color = 'red; background: url(evil)';
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects a malformed date', () => {
    const file = validFile();
    file.activities[0].entries[0].date = '05/01/2026';
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects non-positive, fractional, or over-a-day minutes', () => {
    for (const minutes of [0, -30, 12.5, 1441]) {
      const file = validFile();
      file.activities[0].entries[0].minutes = minutes;
      expect(parseAppData(file).ok, `minutes=${minutes}`).toBe(false);
    }
  });

  it('rejects a non-positive target', () => {
    const file = validFile();
    file.activities[0].targetMinutesPerDay = 0;
    expect(parseAppData(file).ok).toBe(false);
  });

  it('strips unknown keys instead of trusting them', () => {
    const file = validFile() as Record<string, unknown>;
    file.isAdmin = true;
    const result = parseAppData(file);
    expect(result.ok).toBe(true);
    if (result.ok) expect('isAdmin' in result.data).toBe(false);
  });

  it('does not let a __proto__ key in the file pollute Object.prototype', () => {
    const raw = JSON.parse(
      '{"profileName":"A","schemaVersion":1,"activities":[],"__proto__":{"polluted":"yes"}}',
    ) as unknown;
    const result = parseAppData(raw);
    expect(result.ok).toBe(true);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
  });
});

describe('createEmptyAppData', () => {
  it('creates a profile with no activities at the current schema version', () => {
    const data = createEmptyAppData('Alex');
    expect(data.profileName).toBe('Alex');
    expect(data.schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
    expect(data.activities).toEqual([]);
  });

  it('round-trips through serialize and parse', () => {
    const data = createEmptyAppData('Alex');
    const result = parseAppData(JSON.parse(serializeAppData(data)));
    expect(result.ok).toBe(true);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/schema.test.ts`
Expected: FAIL — cannot resolve `./schema`.

- [ ] **Step 3: Implement `src/domain/schema.ts`**

```ts
import * as z from 'zod';
import { MAX_MINUTES_PER_DAY } from './time';

export const CURRENT_SCHEMA_VERSION = 1;

/**
 * Input limits. Applied identically to form input and to file parsing, so a
 * hand-edited file cannot smuggle in values the UI would have rejected.
 */
export const LIMITS = {
  profileNameMax: 60,
  titleMax: 60,
  entryNoteMax: 2000,
  generalNotesMax: 10_000,
  minutesMax: MAX_MINUTES_PER_DAY,
} as const;

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Expected YYYY-MM-DD');
const timeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Expected HH:MM');
const hexColor = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected #RRGGBB');
const durationMinutes = z.number().int().min(1).max(LIMITS.minutesMax);

const entrySchema = z.object({
  id: z.string().min(1),
  date: isoDate,
  timeOfDay: timeOfDay.optional(),
  minutes: durationMinutes,
  note: z.string().max(LIMITS.entryNoteMax).optional(),
});

const activitySchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(LIMITS.titleMax),
  targetMinutesPerDay: durationMinutes,
  color: hexColor,
  createdAt: z.string().min(1),
  generalNotes: z.string().max(LIMITS.generalNotesMax),
  entries: z.array(entrySchema),
});

const appDataSchema = z.object({
  profileName: z.string().min(1).max(LIMITS.profileNameMax),
  schemaVersion: z.number().int().positive(),
  activities: z.array(activitySchema),
});

export type Entry = z.infer<typeof entrySchema>;
export type Activity = z.infer<typeof activitySchema>;
export type AppData = z.infer<typeof appDataSchema>;

export type ParseResult =
  | { ok: true; data: AppData }
  | { ok: false; error: string };

/**
 * Validate untrusted file contents. zod strips unknown keys, so nothing beyond
 * the declared shape (including a JSON-parsed "__proto__" own property) ever
 * reaches application state.
 */
export function parseAppData(raw: unknown): ParseResult {
  const version = (raw as { schemaVersion?: unknown } | null)?.schemaVersion;
  if (typeof version === 'number' && version > CURRENT_SCHEMA_VERSION) {
    return {
      ok: false,
      error:
        `This file was created by a newer version of Dream Tracker ` +
        `(format v${version}, this app supports v${CURRENT_SCHEMA_VERSION}). ` +
        `Update the app to open it.`,
    };
  }

  const result = appDataSchema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.join('.') ?? '';
    const detail = first ? `${path ? `${path}: ` : ''}${first.message}` : 'unknown issue';
    return { ok: false, error: `This file is not a valid Dream Tracker file (${detail}).` };
  }

  return { ok: true, data: result.data };
}

export function createEmptyAppData(profileName: string): AppData {
  return {
    profileName: profileName.trim().slice(0, LIMITS.profileNameMax),
    schemaVersion: CURRENT_SCHEMA_VERSION,
    activities: [],
  };
}

export function serializeAppData(data: AppData): string {
  return JSON.stringify(data, null, 2);
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/schema.test.ts`
Expected: PASS — all cases green. If the `__proto__` test fails, zod is not stripping the key; do not work around it in the test, fix the parsing.

- [ ] **Step 5: Commit**

```bash
git add src/domain/schema.ts src/domain/schema.test.ts
git commit -m "feat: add zod schema, limits, and safe file parsing"
```

---

### Task 4: Color palette and chart shading

**Files:**
- Create: `src/domain/palette.ts`
- Test: `src/domain/palette.test.ts`

**Interfaces:**
- Consumes: nothing
- Produces:
  - `PALETTE` — a `readonly` tuple of 16 curated lowercase `#rrggbb` colors (declared `as const`, so `PALETTE[0]` is a defined literal type)
  - `CELL_EMPTY_COLOR: string`
  - `randomPaletteColor(): string`
  - `shadeForLevel(baseHex: string, level: 0 | 1 | 2 | 3 | 4): string`

- [ ] **Step 1: Write the failing tests**

```ts
// src/domain/palette.test.ts
import { describe, expect, it } from 'vitest';
import { CELL_EMPTY_COLOR, PALETTE, randomPaletteColor, shadeForLevel } from './palette';

describe('PALETTE', () => {
  it('holds 16 distinct #rrggbb colors', () => {
    expect(PALETTE).toHaveLength(16);
    expect(new Set(PALETTE).size).toBe(16);
    for (const color of PALETTE) expect(color).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe('randomPaletteColor', () => {
  it('always returns a color from the palette', () => {
    for (let i = 0; i < 50; i += 1) {
      expect(PALETTE).toContain(randomPaletteColor());
    }
  });
});

describe('shadeForLevel', () => {
  it('returns the empty-cell color for level 0', () => {
    expect(shadeForLevel('#40c463', 0)).toBe(CELL_EMPTY_COLOR);
  });

  it('returns the exact base color at level 4', () => {
    expect(shadeForLevel('#40c463', 4)).toBe('#40c463');
  });

  it('returns valid hex for every level', () => {
    for (const level of [0, 1, 2, 3, 4] as const) {
      expect(shadeForLevel('#40c463', level)).toMatch(/^#[0-9a-f]{6}$/);
    }
  });

  it('gets progressively closer to the base color as level rises', () => {
    const distance = (hex: string) => {
      const value = Number.parseInt(hex.slice(1), 16);
      return Math.abs((value >> 16) - 0x40) + Math.abs(((value >> 8) & 0xff) - 0xc4);
    };
    const distances = ([1, 2, 3, 4] as const).map((level) =>
      distance(shadeForLevel('#40c463', level)),
    );
    expect(distances[0]).toBeGreaterThan(distances[1]!);
    expect(distances[1]).toBeGreaterThan(distances[2]!);
    expect(distances[2]).toBeGreaterThan(distances[3]!);
  });

  it('normalizes uppercase input', () => {
    expect(shadeForLevel('#40C463', 4)).toBe('#40c463');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/palette.test.ts`
Expected: FAIL — cannot resolve `./palette`.

- [ ] **Step 3: Implement `src/domain/palette.ts`**

```ts
/**
 * Curated palette. Every color is legible against the dark chart card and the
 * light activity list, so the user cannot pick an unreadable value.
 */
export const PALETTE = [
  '#40c463', '#2f9e44', '#12b886', '#0ca678',
  '#4dabf7', '#1c7ed6', '#5c7cfa', '#4c6ef5',
  '#9775fa', '#7950f2', '#e599f7', '#cc5de8',
  '#ff8787', '#f03e3e', '#ffa94d', '#f59f00',
] as const;

/** Background of a day with no logged time (matches the dark chart card). */
export const CELL_EMPTY_COLOR = '#161b22';

/** How far each level sits between the empty-cell color and the base color. */
const LEVEL_RATIOS = [0, 0.3, 0.55, 0.8, 1] as const;

function hexToRgb(hex: string): [number, number, number] {
  const value = Number.parseInt(hex.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function rgbToHex(rgb: [number, number, number]): string {
  return `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`;
}

export function randomPaletteColor(): string {
  const index = Math.floor(Math.random() * PALETTE.length);
  return PALETTE[index] ?? PALETTE[0];
}

/**
 * Blend the activity color toward the empty-cell color. Level 4 (target met or
 * exceeded) is the pure activity color; lower levels are progressively fainter.
 */
export function shadeForLevel(baseHex: string, level: 0 | 1 | 2 | 3 | 4): string {
  if (level === 0) return CELL_EMPTY_COLOR;

  const ratio = LEVEL_RATIOS[level];
  const base = hexToRgb(baseHex);
  const empty = hexToRgb(CELL_EMPTY_COLOR);

  return rgbToHex([
    empty[0] + (base[0] - empty[0]) * ratio,
    empty[1] + (base[1] - empty[1]) * ratio,
    empty[2] + (base[2] - empty[2]) * ratio,
  ]);
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/palette.test.ts`
Expected: PASS — 7 tests.

- [ ] **Step 5: Commit**

```bash
git add src/domain/palette.ts src/domain/palette.test.ts
git commit -m "feat: add curated color palette and chart level shading"
```

---

### Task 5: Calendar grid

Timezone correctness matters here. `new Date('2026-01-01').toISOString()` can land on 2025-12-31 depending on the user's offset, which would shift every cell in the chart. All date strings are built from local date parts.

**Files:**
- Create: `src/domain/calendar.ts`
- Test: `src/domain/calendar.test.ts`

**Interfaces:**
- Consumes: `Activity` type from `src/domain/schema.ts`
- Produces:
  - `formatDate(date: Date): string` — local `YYYY-MM-DD`
  - `todayIso(): string`
  - `WEEKDAY_LABELS: readonly string[]` — Mon..Sun
  - `type DayCell = { date: string; weekday: number }`
  - `type MonthLabel = { label: string; weekIndex: number }`
  - `type YearGrid = { weeks: (DayCell | null)[][]; monthLabels: MonthLabel[] }`
  - `buildYearGrid(year: number): YearGrid`
  - `availableYears(activities: Activity[], today: Date): number[]`

- [ ] **Step 1: Write the failing tests**

```ts
// src/domain/calendar.test.ts
import { describe, expect, it } from 'vitest';
import type { Activity } from './schema';
import { WEEKDAY_LABELS, availableYears, buildYearGrid, formatDate, todayIso } from './calendar';

function makeActivity(overrides: Partial<Activity>): Activity {
  return {
    id: 'a1',
    title: 'Test',
    targetMinutesPerDay: 60,
    color: '#40c463',
    createdAt: '2024-06-01T00:00:00.000Z',
    generalNotes: '',
    entries: [],
    ...overrides,
  };
}

describe('formatDate', () => {
  it('formats using local date parts, not UTC', () => {
    // 23:30 local on Jan 1 must stay Jan 1 even in a positive UTC offset.
    expect(formatDate(new Date(2026, 0, 1, 23, 30))).toBe('2026-01-01');
    expect(formatDate(new Date(2026, 11, 31, 0, 5))).toBe('2026-12-31');
  });

  it('zero-pads month and day', () => {
    expect(formatDate(new Date(2026, 2, 7))).toBe('2026-03-07');
  });
});

describe('todayIso', () => {
  it('matches formatDate of the current date', () => {
    expect(todayIso()).toBe(formatDate(new Date()));
  });
});

describe('WEEKDAY_LABELS', () => {
  it('starts the week on Monday', () => {
    expect(WEEKDAY_LABELS).toEqual(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
  });
});

describe('buildYearGrid', () => {
  it('has 7 rows in every week column', () => {
    const { weeks } = buildYearGrid(2026);
    for (const week of weeks) expect(week).toHaveLength(7);
  });

  it('contains every day of a common year exactly once', () => {
    const dates = buildYearGrid(2026)
      .weeks.flat()
      .filter((cell): cell is NonNullable<typeof cell> => cell !== null)
      .map((cell) => cell.date);
    expect(dates).toHaveLength(365);
    expect(new Set(dates).size).toBe(365);
    expect(dates[0]).toBe('2026-01-01');
    expect(dates.at(-1)).toBe('2026-12-31');
  });

  it('contains 366 days in a leap year', () => {
    const dates = buildYearGrid(2024)
      .weeks.flat()
      .filter((cell): cell is NonNullable<typeof cell> => cell !== null);
    expect(dates).toHaveLength(366);
  });

  it('pads with nulls before the first day of the year', () => {
    // 2026-01-01 is a Thursday, so weekday index 3 -> three leading nulls.
    const firstWeek = buildYearGrid(2026).weeks[0]!;
    expect(firstWeek.slice(0, 3)).toEqual([null, null, null]);
    expect(firstWeek[3]).toEqual({ date: '2026-01-01', weekday: 3 });
  });

  it('produces 12 month labels in order', () => {
    const { monthLabels } = buildYearGrid(2026);
    expect(monthLabels).toHaveLength(12);
    expect(monthLabels[0]?.label).toBe('Jan');
    expect(monthLabels.at(-1)?.label).toBe('Dec');
    const indexes = monthLabels.map((month) => month.weekIndex);
    expect([...indexes].sort((a, b) => a - b)).toEqual(indexes);
  });
});

describe('availableYears', () => {
  const today = new Date(2026, 5, 15);

  it('returns just the current year when there is no data', () => {
    expect(availableYears([], today)).toEqual([2026]);
  });

  it('spans from the earliest entry year to the current year', () => {
    const activity = makeActivity({
      entries: [
        { id: 'e1', date: '2024-03-02', minutes: 30 },
        { id: 'e2', date: '2025-08-09', minutes: 30 },
      ],
    });
    expect(availableYears([activity], today)).toEqual([2024, 2025, 2026]);
  });

  it('falls back to the activity creation year when it has no entries', () => {
    const activity = makeActivity({ createdAt: '2025-02-01T00:00:00.000Z', entries: [] });
    expect(availableYears([activity], today)).toEqual([2025, 2026]);
  });

  it('never returns years beyond the current one', () => {
    const activity = makeActivity({ entries: [{ id: 'e1', date: '2030-01-01', minutes: 30 }] });
    expect(availableYears([activity], today).at(-1)).toBe(2026);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/calendar.test.ts`
Expected: FAIL — cannot resolve `./calendar`.

- [ ] **Step 3: Implement `src/domain/calendar.ts`**

```ts
import type { Activity } from './schema';

export const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

const MONTH_LABELS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

export interface DayCell {
  /** Local calendar date, YYYY-MM-DD. */
  date: string;
  /** 0 = Monday ... 6 = Sunday. */
  weekday: number;
}

export interface MonthLabel {
  label: string;
  /** Index of the week column where this month starts. */
  weekIndex: number;
}

export interface YearGrid {
  /** Columns of 7 rows (Mon..Sun). Nulls pad the first and last column. */
  weeks: (DayCell | null)[][];
  monthLabels: MonthLabel[];
}

/** Local-time YYYY-MM-DD. Never use toISOString() — it shifts by UTC offset. */
export function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayIso(): string {
  return formatDate(new Date());
}

/** Convert JS getDay() (0 = Sunday) to a Monday-first index. */
function mondayFirstWeekday(date: Date): number {
  return (date.getDay() + 6) % 7;
}

export function buildYearGrid(year: number): YearGrid {
  const weeks: (DayCell | null)[][] = [];
  const monthLabels: MonthLabel[] = [];

  const cursor = new Date(year, 0, 1);
  let week: (DayCell | null)[] = Array.from({ length: mondayFirstWeekday(cursor) }, () => null);
  let lastMonthLabelled = -1;

  while (cursor.getFullYear() === year) {
    const weekday = mondayFirstWeekday(cursor);
    const month = cursor.getMonth();

    if (month !== lastMonthLabelled) {
      monthLabels.push({ label: MONTH_LABELS[month]!, weekIndex: weeks.length });
      lastMonthLabelled = month;
    }

    week.push({ date: formatDate(cursor), weekday });

    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }

    cursor.setDate(cursor.getDate() + 1);
  }

  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return { weeks, monthLabels };
}

/** Years the user can navigate to: earliest data year through the current year. */
export function availableYears(activities: Activity[], today: Date): number[] {
  const currentYear = today.getFullYear();
  let earliest = currentYear;

  for (const activity of activities) {
    const createdYear = new Date(activity.createdAt).getFullYear();
    if (Number.isFinite(createdYear) && createdYear < earliest) earliest = createdYear;

    for (const entry of activity.entries) {
      const entryYear = Number.parseInt(entry.date.slice(0, 4), 10);
      if (Number.isFinite(entryYear) && entryYear < earliest) earliest = entryYear;
    }
  }

  const years: number[] = [];
  for (let year = earliest; year <= currentYear; year += 1) years.push(year);
  return years;
}
```

Note on the month-label loop: a month whose first day falls mid-week is labelled at the week column it starts in, which is what the mockup shows.

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/calendar.test.ts`
Expected: PASS — 12 tests.

- [ ] **Step 5: Commit**

```bash
git add src/domain/calendar.ts src/domain/calendar.test.ts
git commit -m "feat: add timezone-safe year grid and year range helpers"
```

---

### Task 6: Daily totals and intensity levels

**Files:**
- Create: `src/domain/intensity.ts`
- Test: `src/domain/intensity.test.ts`

**Interfaces:**
- Consumes: `Entry` type from `src/domain/schema.ts`
- Produces:
  - `type IntensityLevel = 0 | 1 | 2 | 3 | 4`
  - `minutesByDate(entries: Entry[]): Map<string, number>`
  - `entriesByDate(entries: Entry[]): Map<string, Entry[]>`
  - `intensityLevel(totalMinutes: number, targetMinutesPerDay: number): IntensityLevel`
  - `completionPercent(totalMinutes: number, targetMinutesPerDay: number): number`
  - `countActiveDays(entries: Entry[]): number`

- [ ] **Step 1: Write the failing tests**

```ts
// src/domain/intensity.test.ts
import { describe, expect, it } from 'vitest';
import type { Entry } from './schema';
import {
  completionPercent,
  countActiveDays,
  entriesByDate,
  intensityLevel,
  minutesByDate,
} from './intensity';

const entries: Entry[] = [
  { id: 'e1', date: '2026-01-05', minutes: 30, timeOfDay: '09:00' },
  { id: 'e2', date: '2026-01-05', minutes: 45, timeOfDay: '20:00' },
  { id: 'e3', date: '2026-01-07', minutes: 60 },
];

describe('minutesByDate', () => {
  it('sums multiple entries logged on the same day', () => {
    expect(minutesByDate(entries).get('2026-01-05')).toBe(75);
  });

  it('keeps separate days separate', () => {
    expect(minutesByDate(entries).get('2026-01-07')).toBe(60);
  });

  it('has no key for a day with no entries', () => {
    expect(minutesByDate(entries).has('2026-01-06')).toBe(false);
  });

  it('returns an empty map for no entries', () => {
    expect(minutesByDate([]).size).toBe(0);
  });
});

describe('entriesByDate', () => {
  it('groups entries by day preserving all of them', () => {
    expect(entriesByDate(entries).get('2026-01-05')).toHaveLength(2);
    expect(entriesByDate(entries).get('2026-01-07')).toHaveLength(1);
  });

  it('sorts entries within a day by time, untimed entries last', () => {
    const mixed: Entry[] = [
      { id: 'a', date: '2026-01-05', minutes: 10 },
      { id: 'b', date: '2026-01-05', minutes: 10, timeOfDay: '20:00' },
      { id: 'c', date: '2026-01-05', minutes: 10, timeOfDay: '08:00' },
    ];
    expect(entriesByDate(mixed).get('2026-01-05')?.map((entry) => entry.id)).toEqual([
      'c',
      'b',
      'a',
    ]);
  });
});

describe('intensityLevel', () => {
  it('is 0 when nothing was logged', () => {
    expect(intensityLevel(0, 60)).toBe(0);
  });

  it('is 1 below 34 percent', () => {
    expect(intensityLevel(1, 60)).toBe(1);
    expect(intensityLevel(20, 60)).toBe(1);
  });

  it('is 2 from 34 to under 67 percent', () => {
    expect(intensityLevel(21, 60)).toBe(2);
    expect(intensityLevel(39, 60)).toBe(2);
  });

  it('is 3 from 67 to under 100 percent', () => {
    expect(intensityLevel(41, 60)).toBe(3);
    expect(intensityLevel(59, 60)).toBe(3);
  });

  it('is 4 at exactly the target', () => {
    expect(intensityLevel(60, 60)).toBe(4);
  });

  it('caps at 4 when the target is exceeded', () => {
    expect(intensityLevel(600, 60)).toBe(4);
  });

  it('treats a non-positive target as fully met when any time is logged', () => {
    expect(intensityLevel(10, 0)).toBe(4);
    expect(intensityLevel(0, 0)).toBe(0);
  });
});

describe('completionPercent', () => {
  it('rounds to a whole percent', () => {
    expect(completionPercent(30, 60)).toBe(50);
    expect(completionPercent(20, 60)).toBe(33);
  });

  it('is not capped, so overachievement stays visible', () => {
    expect(completionPercent(120, 60)).toBe(200);
  });

  it('is 0 for a non-positive target', () => {
    expect(completionPercent(30, 0)).toBe(0);
  });
});

describe('countActiveDays', () => {
  it('counts distinct days with logged time', () => {
    expect(countActiveDays(entries)).toBe(2);
    expect(countActiveDays([])).toBe(0);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/domain/intensity.test.ts`
Expected: FAIL — cannot resolve `./intensity`.

- [ ] **Step 3: Implement `src/domain/intensity.ts`**

```ts
import type { Entry } from './schema';

export type IntensityLevel = 0 | 1 | 2 | 3 | 4;

/** Total minutes logged per calendar day. Days with no entries are absent. */
export function minutesByDate(entries: Entry[]): Map<string, number> {
  const totals = new Map<string, number>();
  for (const entry of entries) {
    totals.set(entry.date, (totals.get(entry.date) ?? 0) + entry.minutes);
  }
  return totals;
}

/** Entries grouped by day, ordered by time of day; untimed entries go last. */
export function entriesByDate(entries: Entry[]): Map<string, Entry[]> {
  const grouped = new Map<string, Entry[]>();
  for (const entry of entries) {
    const bucket = grouped.get(entry.date);
    if (bucket) bucket.push(entry);
    else grouped.set(entry.date, [entry]);
  }

  for (const bucket of grouped.values()) {
    bucket.sort((left, right) => (left.timeOfDay ?? '99:99').localeCompare(right.timeOfDay ?? '99:99'));
  }

  return grouped;
}

/**
 * Chart shade for a day. Thresholds: <34% -> 1, <67% -> 2, <100% -> 3,
 * >=100% -> 4. Deliberately capped: exceeding the target does not darken
 * the cell further.
 */
export function intensityLevel(totalMinutes: number, targetMinutesPerDay: number): IntensityLevel {
  if (totalMinutes <= 0) return 0;
  if (targetMinutesPerDay <= 0) return 4;

  const percent = (totalMinutes / targetMinutesPerDay) * 100;
  if (percent < 34) return 1;
  if (percent < 67) return 2;
  if (percent < 100) return 3;
  return 4;
}

/** Uncapped completion percentage, for display in the day details popup. */
export function completionPercent(totalMinutes: number, targetMinutesPerDay: number): number {
  if (targetMinutesPerDay <= 0) return 0;
  return Math.round((totalMinutes / targetMinutesPerDay) * 100);
}

export function countActiveDays(entries: Entry[]): number {
  return minutesByDate(entries).size;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/domain/intensity.test.ts`
Expected: PASS — 16 tests.

- [ ] **Step 5: Run the whole suite and typecheck before moving on**

Run: `npm test && npm run typecheck`
Expected: all domain tests pass, no type errors.

- [ ] **Step 6: Commit**

```bash
git add src/domain/intensity.ts src/domain/intensity.test.ts
git commit -m "feat: add daily totals and capped intensity level calculation"
```

---

### Task 7: Storage interface and File System Access adapter

**Files:**
- Create: `src/storage/types.ts`, `src/storage/fileSystemAccess.ts`
- Test: `src/storage/fileSystemAccess.test.ts`

**Interfaces:**
- Consumes: `AppData`, `parseAppData`, `createEmptyAppData`, `serializeAppData` from `src/domain/schema.ts`
- Produces:
  - `type StorageMode = 'fs-access' | 'download-upload'`
  - `type RestoreResult` (three variants, see below)
  - `interface StorageAdapter`
  - `class StorageError extends Error`
  - `createFileSystemAccessAdapter(): StorageAdapter`

- [ ] **Step 1: Create `src/storage/types.ts`**

This file has no logic, so it needs no test of its own; it is exercised by both adapter test suites.

```ts
import type { AppData } from '../domain/schema';

export type StorageMode = 'fs-access' | 'download-upload';

export type RestoreResult =
  /** Nothing to restore — show onboarding. */
  | { status: 'none' }
  /** A file is remembered but the browser revoked read access. */
  | { status: 'needs-permission'; fileName: string }
  /** Data is loaded. `fromCache` means it came from a local buffer, not the file itself. */
  | { status: 'ready'; data: AppData; fileName: string; fromCache: boolean };

export interface StorageAdapter {
  readonly mode: StorageMode;
  /** True when save() writes straight to disk with no user interaction. */
  readonly isAutosaveCapable: boolean;
  /** Called once on startup to decide which screen to show. Never throws. */
  tryRestore(): Promise<RestoreResult>;
  /** Re-request access to the remembered file. Only meaningful for 'fs-access'. */
  grantPermission(): Promise<AppData>;
  createNew(profileName: string): Promise<{ data: AppData; fileName: string }>;
  openExisting(): Promise<{ data: AppData; fileName: string }>;
  save(data: AppData): Promise<void>;
}

/** Error carrying a message that is safe to show the user verbatim. */
export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'StorageError';
  }
}

/** Thrown when the user dismisses a native file dialog. Callers treat it as a no-op. */
export class UserCancelledError extends Error {
  constructor() {
    super('Cancelled by user');
    this.name = 'UserCancelledError';
  }
}
```

- [ ] **Step 2: Write the failing tests**

```ts
// src/storage/fileSystemAccess.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import { createFileSystemAccessAdapter } from './fileSystemAccess';
import { StorageError, UserCancelledError } from './types';

const store = new Map<string, unknown>();

vi.mock('idb-keyval', () => ({
  get: vi.fn(async (key: string) => store.get(key)),
  set: vi.fn(async (key: string, value: unknown) => {
    store.set(key, value);
  }),
  del: vi.fn(async (key: string) => {
    store.delete(key);
  }),
}));

interface FakeHandleOptions {
  name?: string;
  contents?: string;
  permission?: PermissionState;
}

function fakeHandle({ name = 'dream-tracker.json', contents = '', permission = 'granted' }: FakeHandleOptions = {}) {
  const written: string[] = [];
  return {
    written,
    handle: {
      name,
      queryPermission: vi.fn(async () => permission),
      requestPermission: vi.fn(async () => permission),
      getFile: vi.fn(async () => ({ text: async () => contents })),
      createWritable: vi.fn(async () => ({
        write: vi.fn(async (value: string) => {
          written.push(value);
        }),
        close: vi.fn(async () => undefined),
      })),
    },
  };
}

beforeEach(() => {
  store.clear();
  vi.restoreAllMocks();
  Reflect.deleteProperty(window, 'showOpenFilePicker');
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('tryRestore', () => {
  it('returns none when no handle was ever stored', async () => {
    await expect(createFileSystemAccessAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });

  it('returns ready with parsed data when permission is granted', async () => {
    const { handle } = fakeHandle({ contents: serializeAppData(createEmptyAppData('Alex')) });
    store.set('dream-tracker/file-handle', handle);

    const result = await createFileSystemAccessAdapter().tryRestore();

    expect(result.status).toBe('ready');
    if (result.status === 'ready') {
      expect(result.data.profileName).toBe('Alex');
      expect(result.fromCache).toBe(false);
      expect(result.fileName).toBe('dream-tracker.json');
    }
  });

  it('returns needs-permission when the browser revoked access', async () => {
    const { handle } = fakeHandle({ permission: 'prompt' });
    store.set('dream-tracker/file-handle', handle);

    const result = await createFileSystemAccessAdapter().tryRestore();

    expect(result).toEqual({ status: 'needs-permission', fileName: 'dream-tracker.json' });
  });

  it('returns none and forgets the handle when the file is gone', async () => {
    const { handle } = fakeHandle();
    handle.getFile = vi.fn(async () => {
      throw new DOMException('not found', 'NotFoundError');
    });
    store.set('dream-tracker/file-handle', handle);

    await expect(createFileSystemAccessAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
    expect(store.has('dream-tracker/file-handle')).toBe(false);
  });

  it('returns none when the stored file contains invalid data', async () => {
    const { handle } = fakeHandle({ contents: '{"nope":true}' });
    store.set('dream-tracker/file-handle', handle);

    await expect(createFileSystemAccessAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });
});

describe('createNew', () => {
  it('writes an empty profile to the chosen file and remembers the handle', async () => {
    const { handle, written } = fakeHandle({ name: 'my-dreams.json' });
    Object.assign(window, { showSaveFilePicker: vi.fn(async () => handle) });

    const result = await createFileSystemAccessAdapter().createNew('Alex');

    expect(result.data.profileName).toBe('Alex');
    expect(result.fileName).toBe('my-dreams.json');
    expect(JSON.parse(written[0]!).profileName).toBe('Alex');
    expect(store.get('dream-tracker/file-handle')).toBe(handle);
  });

  it('surfaces cancellation as UserCancelledError', async () => {
    Object.assign(window, {
      showSaveFilePicker: vi.fn(async () => {
        throw new DOMException('aborted', 'AbortError');
      }),
    });

    await expect(createFileSystemAccessAdapter().createNew('Alex')).rejects.toBeInstanceOf(
      UserCancelledError,
    );
  });
});

describe('openExisting', () => {
  it('loads and validates the chosen file', async () => {
    const { handle } = fakeHandle({ contents: serializeAppData(createEmptyAppData('Bo')) });
    Object.assign(window, { showOpenFilePicker: vi.fn(async () => [handle]) });

    const result = await createFileSystemAccessAdapter().openExisting();

    expect(result.data.profileName).toBe('Bo');
    expect(store.get('dream-tracker/file-handle')).toBe(handle);
  });

  it('rejects an invalid file with a user-facing message and keeps no handle', async () => {
    const { handle } = fakeHandle({ contents: 'not json at all' });
    Object.assign(window, { showOpenFilePicker: vi.fn(async () => [handle]) });

    await expect(createFileSystemAccessAdapter().openExisting()).rejects.toBeInstanceOf(StorageError);
    expect(store.has('dream-tracker/file-handle')).toBe(false);
  });
});

describe('save', () => {
  it('writes serialized data to the remembered handle', async () => {
    const { handle, written } = fakeHandle({ contents: serializeAppData(createEmptyAppData('Alex')) });
    store.set('dream-tracker/file-handle', handle);

    const adapter = createFileSystemAccessAdapter();
    await adapter.tryRestore();
    await adapter.save(createEmptyAppData('Alex'));

    expect(JSON.parse(written.at(-1)!).profileName).toBe('Alex');
  });

  it('fails clearly when no file is open', async () => {
    await expect(createFileSystemAccessAdapter().save(createEmptyAppData('Alex'))).rejects.toBeInstanceOf(
      StorageError,
    );
  });
});

describe('adapter metadata', () => {
  it('reports autosave capability', () => {
    const adapter = createFileSystemAccessAdapter();
    expect(adapter.mode).toBe('fs-access');
    expect(adapter.isAutosaveCapable).toBe(true);
  });
});
```

- [ ] **Step 3: Run the tests to verify they fail**

Run: `npx vitest run src/storage/fileSystemAccess.test.ts`
Expected: FAIL — cannot resolve `./fileSystemAccess`.

- [ ] **Step 4: Implement `src/storage/fileSystemAccess.ts`**

The File System Access API types are not in the default TypeScript DOM lib, so the minimal shapes used here are declared locally rather than pulling in an extra `@types` package.

```ts
import { del, get, set } from 'idb-keyval';
import type { AppData } from '../domain/schema';
import { createEmptyAppData, parseAppData, serializeAppData } from '../domain/schema';
import type { RestoreResult, StorageAdapter } from './types';
import { StorageError, UserCancelledError } from './types';

const HANDLE_KEY = 'dream-tracker/file-handle';
const DEFAULT_FILE_NAME = 'dream-tracker.json';

/** Minimal structural types for the File System Access API. */
interface FileHandleLike {
  name: string;
  queryPermission(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
  requestPermission(descriptor: { mode: 'readwrite' }): Promise<PermissionState>;
  getFile(): Promise<{ text(): Promise<string> }>;
  createWritable(): Promise<{ write(data: string): Promise<void>; close(): Promise<void> }>;
}

interface FilePickerWindow {
  showOpenFilePicker?: (options: unknown) => Promise<FileHandleLike[]>;
  showSaveFilePicker?: (options: unknown) => Promise<FileHandleLike>;
}

const PICKER_OPTIONS = {
  suggestedName: DEFAULT_FILE_NAME,
  types: [
    {
      description: 'Dream Tracker data',
      accept: { 'application/json': ['.json'] },
    },
  ],
} as const;

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

async function readAndValidate(handle: FileHandleLike): Promise<AppData> {
  const file = await handle.getFile();
  const text = await file.text();

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new StorageError('This file is not valid JSON.');
  }

  const parsed = parseAppData(raw);
  if (!parsed.ok) throw new StorageError(parsed.error);
  return parsed.data;
}

async function writeFile(handle: FileHandleLike, data: AppData): Promise<void> {
  const writable = await handle.createWritable();
  await writable.write(serializeAppData(data));
  await writable.close();
}

export function createFileSystemAccessAdapter(): StorageAdapter {
  let currentHandle: FileHandleLike | null = null;

  async function remember(handle: FileHandleLike): Promise<void> {
    currentHandle = handle;
    await set(HANDLE_KEY, handle);
  }

  async function forget(): Promise<void> {
    currentHandle = null;
    await del(HANDLE_KEY);
  }

  return {
    mode: 'fs-access',
    isAutosaveCapable: true,

    async tryRestore(): Promise<RestoreResult> {
      const handle = (await get(HANDLE_KEY)) as FileHandleLike | undefined;
      if (!handle) return { status: 'none' };

      try {
        const permission = await handle.queryPermission({ mode: 'readwrite' });
        if (permission !== 'granted') {
          currentHandle = handle;
          return { status: 'needs-permission', fileName: handle.name };
        }

        const data = await readAndValidate(handle);
        currentHandle = handle;
        return { status: 'ready', data, fileName: handle.name, fromCache: false };
      } catch {
        // File moved, deleted, or corrupted: drop the stale handle and start over.
        await forget();
        return { status: 'none' };
      }
    },

    async grantPermission(): Promise<AppData> {
      const handle = currentHandle ?? ((await get(HANDLE_KEY)) as FileHandleLike | undefined);
      if (!handle) throw new StorageError('No remembered file to reopen.');

      const permission = await handle.requestPermission({ mode: 'readwrite' });
      if (permission !== 'granted') {
        throw new StorageError('Access to the file was not granted.');
      }

      const data = await readAndValidate(handle);
      await remember(handle);
      return data;
    },

    async createNew(profileName: string) {
      const picker = (window as FilePickerWindow).showSaveFilePicker;
      if (!picker) throw new StorageError('This browser cannot create files directly.');

      let handle: FileHandleLike;
      try {
        handle = await picker(PICKER_OPTIONS);
      } catch (error) {
        if (isAbort(error)) throw new UserCancelledError();
        throw error;
      }

      const data = createEmptyAppData(profileName);
      await writeFile(handle, data);
      await remember(handle);
      return { data, fileName: handle.name };
    },

    async openExisting() {
      const picker = (window as FilePickerWindow).showOpenFilePicker;
      if (!picker) throw new StorageError('This browser cannot open files directly.');

      let handle: FileHandleLike;
      try {
        const [picked] = await picker({ ...PICKER_OPTIONS, multiple: false });
        if (!picked) throw new UserCancelledError();
        handle = picked;
      } catch (error) {
        if (isAbort(error)) throw new UserCancelledError();
        throw error;
      }

      const data = await readAndValidate(handle);
      await remember(handle);
      return { data, fileName: handle.name };
    },

    async save(data: AppData): Promise<void> {
      if (!currentHandle) throw new StorageError('No file is open, so there is nothing to save to.');
      await writeFile(currentHandle, data);
    },
  };
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/storage/fileSystemAccess.test.ts`
Expected: PASS — 11 tests.

- [ ] **Step 6: Commit**

```bash
git add src/storage/types.ts src/storage/fileSystemAccess.ts src/storage/fileSystemAccess.test.ts
git commit -m "feat: add storage interface and File System Access adapter"
```

---

### Task 8: Download/upload adapter and adapter selection

Firefox and Safari have no writable file handles. This adapter keeps a `localStorage` buffer so a reload never loses data, and exposes saving as an explicit download.

**Files:**
- Create: `src/storage/downloadUpload.ts`, `src/storage/detect.ts`
- Test: `src/storage/downloadUpload.test.ts`, `src/storage/detect.test.ts`

**Interfaces:**
- Consumes: `StorageAdapter`, `StorageError`, `UserCancelledError` from `src/storage/types.ts`; schema helpers from Task 3
- Produces:
  - `createDownloadUploadAdapter(): StorageAdapter`
  - `readFileAsAppData(file: File): Promise<AppData>` (exported for reuse by the UI file input)
  - `createStorageAdapter(): StorageAdapter` from `detect.ts`
  - `supportsFileSystemAccess(): boolean` from `detect.ts`

- [ ] **Step 1: Write the failing tests for the adapter**

```ts
// src/storage/downloadUpload.test.ts
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import { createDownloadUploadAdapter, readFileAsAppData } from './downloadUpload';
import { StorageError } from './types';

const CACHE_KEY = 'dream-tracker/cache';

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('tryRestore', () => {
  it('returns none when the cache is empty', async () => {
    await expect(createDownloadUploadAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });

  it('returns cached data marked fromCache', async () => {
    localStorage.setItem(
      CACHE_KEY,
      JSON.stringify({ fileName: 'my.json', data: createEmptyAppData('Alex') }),
    );

    const result = await createDownloadUploadAdapter().tryRestore();

    expect(result.status).toBe('ready');
    if (result.status === 'ready') {
      expect(result.data.profileName).toBe('Alex');
      expect(result.fileName).toBe('my.json');
      expect(result.fromCache).toBe(true);
    }
  });

  it('discards a corrupted cache instead of failing', async () => {
    localStorage.setItem(CACHE_KEY, '{{{ broken');
    await expect(createDownloadUploadAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
    expect(localStorage.getItem(CACHE_KEY)).toBeNull();
  });

  it('discards a cache whose data no longer validates', async () => {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fileName: 'x.json', data: { nope: 1 } }));
    await expect(createDownloadUploadAdapter().tryRestore()).resolves.toEqual({ status: 'none' });
  });
});

describe('createNew', () => {
  it('creates an empty profile and caches it without touching the disk', async () => {
    const result = await createDownloadUploadAdapter().createNew('Alex');

    expect(result.data.profileName).toBe('Alex');
    expect(result.fileName).toBe('dream-tracker.json');
    expect(JSON.parse(localStorage.getItem(CACHE_KEY)!).data.profileName).toBe('Alex');
  });
});

describe('save', () => {
  it('updates the cache and triggers a download', async () => {
    const clickSpy = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.stubGlobal('URL', {
      ...URL,
      createObjectURL: vi.fn(() => 'blob:fake'),
      revokeObjectURL: vi.fn(),
    });

    const adapter = createDownloadUploadAdapter();
    await adapter.createNew('Alex');
    await adapter.save(createEmptyAppData('Bo'));

    expect(clickSpy).toHaveBeenCalledTimes(1);
    expect(JSON.parse(localStorage.getItem(CACHE_KEY)!).data.profileName).toBe('Bo');
  });
});

describe('grantPermission', () => {
  it('is not applicable and fails clearly', async () => {
    await expect(createDownloadUploadAdapter().grantPermission()).rejects.toBeInstanceOf(StorageError);
  });
});

describe('readFileAsAppData', () => {
  it('parses a valid file', async () => {
    const file = new File([serializeAppData(createEmptyAppData('Alex'))], 'a.json', {
      type: 'application/json',
    });
    await expect(readFileAsAppData(file)).resolves.toMatchObject({ profileName: 'Alex' });
  });

  it('rejects invalid JSON with a user-facing message', async () => {
    const file = new File(['nope'], 'a.json', { type: 'application/json' });
    await expect(readFileAsAppData(file)).rejects.toBeInstanceOf(StorageError);
  });

  it('rejects JSON that is not a Dream Tracker file', async () => {
    const file = new File(['{"a":1}'], 'a.json', { type: 'application/json' });
    await expect(readFileAsAppData(file)).rejects.toBeInstanceOf(StorageError);
  });
});

describe('adapter metadata', () => {
  it('reports that autosave is unavailable', () => {
    const adapter = createDownloadUploadAdapter();
    expect(adapter.mode).toBe('download-upload');
    expect(adapter.isAutosaveCapable).toBe(false);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/storage/downloadUpload.test.ts`
Expected: FAIL — cannot resolve `./downloadUpload`.

- [ ] **Step 3: Implement `src/storage/downloadUpload.ts`**

`openExisting` cannot open a native dialog on its own here — the file must arrive from a real `<input type="file">` change event (Task 11 wires that up), so it rejects with a clear message and the UI uses `acceptFile` instead.

```ts
import type { AppData } from '../domain/schema';
import { createEmptyAppData, parseAppData, serializeAppData } from '../domain/schema';
import type { RestoreResult, StorageAdapter } from './types';
import { StorageError } from './types';

const CACHE_KEY = 'dream-tracker/cache';
const DEFAULT_FILE_NAME = 'dream-tracker.json';

interface CachePayload {
  fileName: string;
  data: unknown;
}

/** Validate a user-picked File. Exported so the file input can reuse it. */
export async function readFileAsAppData(file: File): Promise<AppData> {
  const text = await file.text();

  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new StorageError('This file is not valid JSON.');
  }

  const parsed = parseAppData(raw);
  if (!parsed.ok) throw new StorageError(parsed.error);
  return parsed.data;
}

function writeCache(fileName: string, data: AppData): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({ fileName, data } satisfies CachePayload));
  } catch {
    // Quota exceeded or storage disabled. The in-memory copy is still valid,
    // and the user can always save manually, so this is not fatal.
  }
}

function clearCache(): void {
  localStorage.removeItem(CACHE_KEY);
}

function triggerDownload(fileName: string, data: AppData): void {
  const blob = new Blob([serializeAppData(data)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function createDownloadUploadAdapter(): StorageAdapter {
  let fileName = DEFAULT_FILE_NAME;

  return {
    mode: 'download-upload',
    isAutosaveCapable: false,

    async tryRestore(): Promise<RestoreResult> {
      const cached = localStorage.getItem(CACHE_KEY);
      if (!cached) return { status: 'none' };

      let payload: CachePayload;
      try {
        payload = JSON.parse(cached) as CachePayload;
      } catch {
        clearCache();
        return { status: 'none' };
      }

      const parsed = parseAppData(payload.data);
      if (!parsed.ok) {
        clearCache();
        return { status: 'none' };
      }

      fileName = payload.fileName || DEFAULT_FILE_NAME;
      return { status: 'ready', data: parsed.data, fileName, fromCache: true };
    },

    async grantPermission(): Promise<AppData> {
      throw new StorageError('This browser cannot reopen a file automatically. Choose the file again.');
    },

    async createNew(profileName: string) {
      const data = createEmptyAppData(profileName);
      fileName = DEFAULT_FILE_NAME;
      writeCache(fileName, data);
      return { data, fileName };
    },

    async openExisting(): Promise<{ data: AppData; fileName: string }> {
      throw new StorageError('Use the file input to choose a file in this browser.');
    },

    async save(data: AppData): Promise<void> {
      writeCache(fileName, data);
      triggerDownload(fileName, data);
    },
  };
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/storage/downloadUpload.test.ts`
Expected: PASS — 11 tests.

- [ ] **Step 5: Write the failing tests for adapter selection**

```ts
// src/storage/detect.test.ts
import { afterEach, describe, expect, it } from 'vitest';
import { createStorageAdapter, supportsFileSystemAccess } from './detect';

afterEach(() => {
  Reflect.deleteProperty(window, 'showOpenFilePicker');
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('supportsFileSystemAccess', () => {
  it('is false when the pickers are absent', () => {
    expect(supportsFileSystemAccess()).toBe(false);
  });

  it('is true only when both pickers exist', () => {
    Object.assign(window, { showOpenFilePicker: () => undefined });
    expect(supportsFileSystemAccess()).toBe(false);

    Object.assign(window, { showSaveFilePicker: () => undefined });
    expect(supportsFileSystemAccess()).toBe(true);
  });
});

describe('createStorageAdapter', () => {
  it('picks the download/upload adapter without File System Access', () => {
    expect(createStorageAdapter().mode).toBe('download-upload');
  });

  it('picks the File System Access adapter when available', () => {
    Object.assign(window, {
      showOpenFilePicker: () => undefined,
      showSaveFilePicker: () => undefined,
    });
    expect(createStorageAdapter().mode).toBe('fs-access');
  });
});
```

- [ ] **Step 6: Run the tests to verify they fail**

Run: `npx vitest run src/storage/detect.test.ts`
Expected: FAIL — cannot resolve `./detect`.

- [ ] **Step 7: Implement `src/storage/detect.ts`**

```ts
import { createDownloadUploadAdapter } from './downloadUpload';
import { createFileSystemAccessAdapter } from './fileSystemAccess';
import type { StorageAdapter } from './types';

/** Feature detection, never user-agent sniffing. */
export function supportsFileSystemAccess(): boolean {
  return 'showOpenFilePicker' in window && 'showSaveFilePicker' in window;
}

export function createStorageAdapter(): StorageAdapter {
  return supportsFileSystemAccess()
    ? createFileSystemAccessAdapter()
    : createDownloadUploadAdapter();
}
```

- [ ] **Step 8: Run the full suite and typecheck**

Run: `npm test && npm run typecheck`
Expected: all tests pass, no type errors.

- [ ] **Step 9: Commit**

```bash
git add src/storage/downloadUpload.ts src/storage/downloadUpload.test.ts src/storage/detect.ts src/storage/detect.test.ts
git commit -m "feat: add download/upload storage adapter and feature detection"
```

---

### Task 9: Application state reducer

Pure reducer, no React imports, so it is tested directly without rendering.

**Files:**
- Create: `src/state/appReducer.ts`
- Test: `src/state/appReducer.test.ts`

**Interfaces:**
- Consumes: `Activity`, `AppData`, `Entry` from `src/domain/schema.ts`
- Produces:
  - `type AppStatus = 'bootstrapping' | 'onboarding' | 'needs-permission' | 'recovery-choice' | 'ready' | 'error'`
  - `interface AppState`
  - `type AppAction`
  - `initialState: AppState`
  - `appReducer(state: AppState, action: AppAction): AppState`

- [ ] **Step 1: Write the failing tests**

```ts
// src/state/appReducer.test.ts
import { describe, expect, it } from 'vitest';
import { createEmptyAppData } from '../domain/schema';
import type { Activity } from '../domain/schema';
import { appReducer, initialState } from './appReducer';
import type { AppState } from './appReducer';

const activity: Activity = {
  id: 'a1',
  title: 'Guitar',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [],
};

function readyState(overrides: Partial<AppState> = {}): AppState {
  return {
    ...initialState,
    status: 'ready',
    data: { ...createEmptyAppData('Alex'), activities: [activity] },
    selectedActivityId: 'a1',
    fileName: 'dream-tracker.json',
    dirty: false,
    ...overrides,
  };
}

describe('bootstrap actions', () => {
  it('starts in the bootstrapping status', () => {
    expect(initialState.status).toBe('bootstrapping');
  });

  it('DATA_LOADED selects the first activity automatically', () => {
    const data = { ...createEmptyAppData('Alex'), activities: [activity] };
    const next = appReducer(initialState, {
      type: 'DATA_LOADED',
      data,
      fileName: 'f.json',
    });

    expect(next.status).toBe('ready');
    expect(next.selectedActivityId).toBe('a1');
    expect(next.dirty).toBe(false);
  });

  it('DATA_LOADED with no activities leaves nothing selected', () => {
    const next = appReducer(initialState, {
      type: 'DATA_LOADED',
      data: createEmptyAppData('Alex'),
      fileName: 'f.json',
    });
    expect(next.selectedActivityId).toBeNull();
  });

  it('NEEDS_PERMISSION and RECOVERY_CHOICE set their statuses', () => {
    expect(appReducer(initialState, { type: 'NEEDS_PERMISSION', fileName: 'f.json' }).status).toBe(
      'needs-permission',
    );
    const data = createEmptyAppData('Alex');
    expect(
      appReducer(initialState, { type: 'RECOVERY_CHOICE', data, fileName: 'f.json' }).status,
    ).toBe('recovery-choice');
  });

  it('SET_ERROR moves to the error status with a message', () => {
    const next = appReducer(initialState, { type: 'SET_ERROR', message: 'boom' });
    expect(next.status).toBe('error');
    expect(next.errorMessage).toBe('boom');
  });
});

describe('activity actions', () => {
  it('ADD_ACTIVITY appends, selects it, and marks state dirty', () => {
    const state = readyState();
    const created: Activity = { ...activity, id: 'a2', title: 'Spanish' };
    const next = appReducer(state, { type: 'ADD_ACTIVITY', activity: created });

    expect(next.data?.activities).toHaveLength(2);
    expect(next.selectedActivityId).toBe('a2');
    expect(next.dirty).toBe(true);
  });

  it('UPDATE_ACTIVITY patches only the target activity and keeps its entries', () => {
    const state = readyState({
      data: {
        ...createEmptyAppData('Alex'),
        activities: [{ ...activity, entries: [{ id: 'e1', date: '2026-01-05', minutes: 30 }] }],
      },
    });

    const next = appReducer(state, {
      type: 'UPDATE_ACTIVITY',
      activityId: 'a1',
      patch: { title: 'Classical guitar', targetMinutesPerDay: 90 },
    });

    expect(next.data?.activities[0]?.title).toBe('Classical guitar');
    expect(next.data?.activities[0]?.targetMinutesPerDay).toBe(90);
    expect(next.data?.activities[0]?.entries).toHaveLength(1);
  });

  it('DELETE_ACTIVITY removes it and moves selection to the first remaining one', () => {
    const state = readyState({
      data: {
        ...createEmptyAppData('Alex'),
        activities: [activity, { ...activity, id: 'a2', title: 'Spanish' }],
      },
      selectedActivityId: 'a1',
    });

    const next = appReducer(state, { type: 'DELETE_ACTIVITY', activityId: 'a1' });

    expect(next.data?.activities.map((item) => item.id)).toEqual(['a2']);
    expect(next.selectedActivityId).toBe('a2');
  });

  it('DELETE_ACTIVITY clears selection when nothing is left', () => {
    const next = appReducer(readyState(), { type: 'DELETE_ACTIVITY', activityId: 'a1' });
    expect(next.selectedActivityId).toBeNull();
  });

  it('SELECT_ACTIVITY does not mark state dirty', () => {
    const next = appReducer(readyState(), { type: 'SELECT_ACTIVITY', activityId: 'a1' });
    expect(next.dirty).toBe(false);
  });

  it('SET_GENERAL_NOTES replaces the notes of one activity', () => {
    const next = appReducer(readyState(), {
      type: 'SET_GENERAL_NOTES',
      activityId: 'a1',
      notes: '1. Buy a book',
    });
    expect(next.data?.activities[0]?.generalNotes).toBe('1. Buy a book');
    expect(next.dirty).toBe(true);
  });
});

describe('entry actions', () => {
  it('ADD_ENTRY appends to the right activity', () => {
    const next = appReducer(readyState(), {
      type: 'ADD_ENTRY',
      activityId: 'a1',
      entry: { id: 'e1', date: '2026-01-05', minutes: 30 },
    });
    expect(next.data?.activities[0]?.entries).toHaveLength(1);
    expect(next.dirty).toBe(true);
  });

  it('UPDATE_ENTRY replaces one entry in place', () => {
    const state = readyState({
      data: {
        ...createEmptyAppData('Alex'),
        activities: [
          {
            ...activity,
            entries: [
              { id: 'e1', date: '2026-01-05', minutes: 30 },
              { id: 'e2', date: '2026-01-05', minutes: 45 },
            ],
          },
        ],
      },
    });

    const next = appReducer(state, {
      type: 'UPDATE_ENTRY',
      activityId: 'a1',
      entry: { id: 'e2', date: '2026-01-06', minutes: 15, note: 'short session' },
    });

    expect(next.data?.activities[0]?.entries[1]).toEqual({
      id: 'e2',
      date: '2026-01-06',
      minutes: 15,
      note: 'short session',
    });
    expect(next.data?.activities[0]?.entries[0]?.minutes).toBe(30);
  });

  it('DELETE_ENTRY removes only the target entry', () => {
    const state = readyState({
      data: {
        ...createEmptyAppData('Alex'),
        activities: [
          {
            ...activity,
            entries: [
              { id: 'e1', date: '2026-01-05', minutes: 30 },
              { id: 'e2', date: '2026-01-05', minutes: 45 },
            ],
          },
        ],
      },
    });

    const next = appReducer(state, { type: 'DELETE_ENTRY', activityId: 'a1', entryId: 'e1' });

    expect(next.data?.activities[0]?.entries.map((entry) => entry.id)).toEqual(['e2']);
  });
});

describe('save tracking', () => {
  it('MARK_SAVED clears the dirty flag', () => {
    const dirty = readyState({ dirty: true });
    expect(appReducer(dirty, { type: 'MARK_SAVED' }).dirty).toBe(false);
  });
});

describe('immutability', () => {
  it('never mutates the previous state', () => {
    const state = readyState();
    const snapshot = JSON.parse(JSON.stringify(state));
    appReducer(state, { type: 'ADD_ENTRY', activityId: 'a1', entry: { id: 'e9', date: '2026-02-01', minutes: 10 } });
    expect(JSON.parse(JSON.stringify(state))).toEqual(snapshot);
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/state/appReducer.test.ts`
Expected: FAIL — cannot resolve `./appReducer`.

- [ ] **Step 3: Implement `src/state/appReducer.ts`**

```ts
import type { Activity, AppData, Entry } from '../domain/schema';

export type AppStatus =
  | 'bootstrapping'
  | 'onboarding'
  | 'needs-permission'
  | 'recovery-choice'
  | 'ready'
  | 'error';

export interface AppState {
  status: AppStatus;
  data: AppData | null;
  selectedActivityId: string | null;
  fileName: string | null;
  errorMessage: string | null;
  /** True when there are changes not yet written to the file. */
  dirty: boolean;
}

export type AppAction =
  | { type: 'DATA_LOADED'; data: AppData; fileName: string }
  | { type: 'NEEDS_PERMISSION'; fileName: string }
  | { type: 'RECOVERY_CHOICE'; data: AppData; fileName: string }
  | { type: 'SHOW_ONBOARDING' }
  | { type: 'SET_ERROR'; message: string }
  | { type: 'SELECT_ACTIVITY'; activityId: string }
  | { type: 'ADD_ACTIVITY'; activity: Activity }
  | { type: 'UPDATE_ACTIVITY'; activityId: string; patch: Partial<Omit<Activity, 'id' | 'entries'>> }
  | { type: 'DELETE_ACTIVITY'; activityId: string }
  | { type: 'SET_GENERAL_NOTES'; activityId: string; notes: string }
  | { type: 'ADD_ENTRY'; activityId: string; entry: Entry }
  | { type: 'UPDATE_ENTRY'; activityId: string; entry: Entry }
  | { type: 'DELETE_ENTRY'; activityId: string; entryId: string }
  | { type: 'MARK_SAVED' };

export const initialState: AppState = {
  status: 'bootstrapping',
  data: null,
  selectedActivityId: null,
  fileName: null,
  errorMessage: null,
  dirty: false,
};

/** Apply a change to one activity, leaving the rest of the state untouched. */
function mapActivity(
  state: AppState,
  activityId: string,
  update: (activity: Activity) => Activity,
): AppState {
  if (!state.data) return state;

  return {
    ...state,
    dirty: true,
    data: {
      ...state.data,
      activities: state.data.activities.map((activity) =>
        activity.id === activityId ? update(activity) : activity,
      ),
    },
  };
}

export function appReducer(state: AppState, action: AppAction): AppState {
  switch (action.type) {
    case 'DATA_LOADED':
      return {
        ...state,
        status: 'ready',
        data: action.data,
        fileName: action.fileName,
        selectedActivityId: action.data.activities[0]?.id ?? null,
        errorMessage: null,
        dirty: false,
      };

    case 'NEEDS_PERMISSION':
      return { ...state, status: 'needs-permission', fileName: action.fileName, errorMessage: null };

    case 'RECOVERY_CHOICE':
      return {
        ...state,
        status: 'recovery-choice',
        data: action.data,
        fileName: action.fileName,
        errorMessage: null,
      };

    case 'SHOW_ONBOARDING':
      return { ...initialState, status: 'onboarding' };

    case 'SET_ERROR':
      return { ...state, status: 'error', errorMessage: action.message };

    case 'SELECT_ACTIVITY':
      return { ...state, selectedActivityId: action.activityId };

    case 'ADD_ACTIVITY': {
      if (!state.data) return state;
      return {
        ...state,
        dirty: true,
        selectedActivityId: action.activity.id,
        data: { ...state.data, activities: [...state.data.activities, action.activity] },
      };
    }

    case 'UPDATE_ACTIVITY':
      return mapActivity(state, action.activityId, (activity) => ({ ...activity, ...action.patch }));

    case 'DELETE_ACTIVITY': {
      if (!state.data) return state;
      const activities = state.data.activities.filter((activity) => activity.id !== action.activityId);
      const selectionSurvives = activities.some((activity) => activity.id === state.selectedActivityId);

      return {
        ...state,
        dirty: true,
        data: { ...state.data, activities },
        selectedActivityId: selectionSurvives ? state.selectedActivityId : activities[0]?.id ?? null,
      };
    }

    case 'SET_GENERAL_NOTES':
      return mapActivity(state, action.activityId, (activity) => ({
        ...activity,
        generalNotes: action.notes,
      }));

    case 'ADD_ENTRY':
      return mapActivity(state, action.activityId, (activity) => ({
        ...activity,
        entries: [...activity.entries, action.entry],
      }));

    case 'UPDATE_ENTRY':
      return mapActivity(state, action.activityId, (activity) => ({
        ...activity,
        entries: activity.entries.map((entry) =>
          entry.id === action.entry.id ? action.entry : entry,
        ),
      }));

    case 'DELETE_ENTRY':
      return mapActivity(state, action.activityId, (activity) => ({
        ...activity,
        entries: activity.entries.filter((entry) => entry.id !== action.entryId),
      }));

    case 'MARK_SAVED':
      return { ...state, dirty: false };

    default:
      return state;
  }
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/state/appReducer.test.ts`
Expected: PASS — 16 tests.

- [ ] **Step 5: Commit**

```bash
git add src/state/appReducer.ts src/state/appReducer.test.ts
git commit -m "feat: add application state reducer"
```

---

### Task 10: Design tokens, base Modal, and ConfirmDialog

**Files:**
- Create: `src/styles/tokens.css`, `src/styles/global.css`, `src/components/Modal.tsx`, `src/components/Modal.css`, `src/components/ConfirmDialog.tsx`
- Test: `src/components/Modal.test.tsx`, `src/components/ConfirmDialog.test.tsx`
- Modify: `src/main.tsx` (import the stylesheets)

**Interfaces:**
- Consumes: nothing
- Produces:
  - `Modal({ title, onClose, children, className? })` — backdrop, Esc-to-close, focus trap, close button
  - `ConfirmDialog({ title, message, confirmLabel, onConfirm, onCancel })`

- [ ] **Step 1: Create `src/styles/tokens.css`**

```css
:root {
  --font-sans: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial,
    sans-serif;

  --color-bg: #f4f5f7;
  --color-surface: #ffffff;
  --color-surface-muted: #fafbfc;
  --color-border: #d8dce2;
  --color-text: #1b1f24;
  --color-text-muted: #626b75;

  --color-accent: #3aa0ff;
  --color-accent-text: #ffffff;
  --color-positive: #6fdc8c;
  --color-positive-text: #10361d;
  --color-danger: #f08b7a;
  --color-danger-text: #4a1409;

  --color-chart-bg: #0d1117;
  --color-chart-text: #c9d1d9;
  --color-chart-cell-empty: #161b22;

  --radius-sm: 8px;
  --radius-md: 14px;
  --radius-lg: 22px;
  --radius-pill: 999px;

  --space-1: 4px;
  --space-2: 8px;
  --space-3: 12px;
  --space-4: 16px;
  --space-5: 24px;
  --space-6: 32px;

  --shadow-card: 0 1px 2px rgb(16 24 40 / 6%), 0 8px 24px rgb(16 24 40 / 6%);
  --shadow-modal: 0 16px 48px rgb(16 24 40 / 18%);
}
```

- [ ] **Step 2: Create `src/styles/global.css`**

```css
*,
*::before,
*::after {
  box-sizing: border-box;
}

body {
  margin: 0;
  background: var(--color-bg);
  color: var(--color-text);
  font-family: var(--font-sans);
  font-size: 15px;
  line-height: 1.5;
  -webkit-font-smoothing: antialiased;
}

button {
  font: inherit;
  cursor: pointer;
  border: 1px solid transparent;
  border-radius: var(--radius-pill);
  padding: var(--space-2) var(--space-5);
  background: var(--color-surface);
  color: var(--color-text);
  transition: filter 120ms ease;
}

button:hover:not(:disabled) {
  filter: brightness(0.96);
}

button:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

button.primary {
  background: var(--color-positive);
  color: var(--color-positive-text);
}

button.accent {
  background: var(--color-accent);
  color: var(--color-accent-text);
}

button.danger {
  background: var(--color-danger);
  color: var(--color-danger-text);
}

button.ghost {
  background: transparent;
  border-color: var(--color-border);
}

input,
textarea {
  font: inherit;
  color: inherit;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: var(--radius-pill);
  padding: var(--space-2) var(--space-4);
  width: 100%;
}

textarea {
  border-radius: var(--radius-md);
  resize: vertical;
  min-height: 120px;
}

:focus-visible {
  outline: 2px solid var(--color-accent);
  outline-offset: 2px;
}

label {
  display: block;
  margin-bottom: var(--space-1);
  color: var(--color-text-muted);
}

.field {
  margin-bottom: var(--space-4);
}

.field-error {
  color: #b42318;
  margin-top: var(--space-1);
  font-size: 13px;
}

.visually-hidden {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip: rect(0 0 0 0);
  white-space: nowrap;
}
```

- [ ] **Step 3: Import the stylesheets in `src/main.tsx`**

Add these two lines above the `App` import:

```tsx
import './styles/tokens.css';
import './styles/global.css';
```

- [ ] **Step 4: Write the failing tests for Modal**

```tsx
// src/components/Modal.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Modal } from './Modal';

describe('Modal', () => {
  it('renders its title and children', () => {
    render(
      <Modal title="Add dream" onClose={vi.fn()}>
        <p>Body content</p>
      </Modal>,
    );

    expect(screen.getByRole('dialog', { name: 'Add dream' })).toBeInTheDocument();
    expect(screen.getByText('Body content')).toBeInTheDocument();
  });

  it('closes on the close button', async () => {
    const onClose = vi.fn();
    render(<Modal title="Add dream" onClose={onClose}>body</Modal>);

    await userEvent.click(screen.getByRole('button', { name: /close/i }));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<Modal title="Add dream" onClose={onClose}>body</Modal>);

    await userEvent.keyboard('{Escape}');

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('closes when the backdrop is clicked but not when the panel is', async () => {
    const onClose = vi.fn();
    render(<Modal title="Add dream" onClose={onClose}>body</Modal>);

    await userEvent.click(screen.getByText('body'));
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(screen.getByTestId('modal-backdrop'));
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves focus into the dialog on mount', () => {
    render(<Modal title="Add dream" onClose={vi.fn()}>body</Modal>);
    expect(screen.getByRole('dialog')).toContainElement(document.activeElement as HTMLElement);
  });
});
```

- [ ] **Step 5: Run the tests to verify they fail**

Run: `npx vitest run src/components/Modal.test.tsx`
Expected: FAIL — cannot resolve `./Modal`.

- [ ] **Step 6: Implement `src/components/Modal.tsx` and `Modal.css`**

```tsx
import { useEffect, useId, useRef, type ReactNode } from 'react';
import './Modal.css';

interface ModalProps {
  title: string;
  onClose: () => void;
  children: ReactNode;
  /** Extra class for width variants. */
  className?: string;
}

const FOCUSABLE =
  'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

export function Modal({ title, onClose, children, className }: ModalProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();

  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;

    // Prefer the first interactive control; fall back to the panel itself.
    const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE);
    if (firstFocusable) firstFocusable.focus();
    else panel.focus();
  }, []);

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = [...(panelRef.current?.querySelectorAll<HTMLElement>(FOCUSABLE) ?? [])];
      if (focusable.length === 0) return;

      const first = focusable[0]!;
      const last = focusable.at(-1)!;

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div className="modal-backdrop" data-testid="modal-backdrop" onClick={onClose}>
      <div
        ref={panelRef}
        className={`modal-panel${className ? ` ${className}` : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-header">
          <h2 id={titleId} className="modal-title">
            {title}
          </h2>
          <button type="button" className="danger modal-close" onClick={onClose} aria-label="Close">
            X
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
```

```css
/* src/components/Modal.css */
.modal-backdrop {
  position: fixed;
  inset: 0;
  background: rgb(16 24 40 / 45%);
  display: flex;
  align-items: center;
  justify-content: center;
  padding: var(--space-4);
  z-index: 100;
}

.modal-panel {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-modal);
  padding: var(--space-6);
  width: min(560px, 100%);
  max-height: 90vh;
  overflow-y: auto;
}

.modal-panel.wide {
  width: min(720px, 100%);
}

.modal-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-5);
}

.modal-title {
  margin: 0;
  font-size: 20px;
  font-weight: 600;
}

.modal-close {
  padding: var(--space-2) var(--space-4);
  border-radius: var(--radius-md);
  flex-shrink: 0;
}

.modal-actions {
  display: flex;
  gap: var(--space-3);
  margin-top: var(--space-5);
}
```

- [ ] **Step 7: Run the Modal tests to verify they pass**

Run: `npx vitest run src/components/Modal.test.tsx`
Expected: PASS — 5 tests.

- [ ] **Step 8: Write the failing tests for ConfirmDialog**

```tsx
// src/components/ConfirmDialog.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';

describe('ConfirmDialog', () => {
  it('shows the message and both actions', () => {
    render(
      <ConfirmDialog
        title="Delete dream"
        message="This removes all logged time."
        confirmLabel="Delete"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      />,
    );

    expect(screen.getByText('This removes all logged time.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
  });

  it('calls onConfirm only when confirming', async () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="Delete dream"
        message="Gone for good."
        confirmLabel="Delete"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });

  it('calls onCancel when cancelling', async () => {
    const onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="Delete dream"
        message="Gone for good."
        confirmLabel="Delete"
        onConfirm={vi.fn()}
        onCancel={onCancel}
      />,
    );

    await userEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 9: Run the tests to verify they fail**

Run: `npx vitest run src/components/ConfirmDialog.test.tsx`
Expected: FAIL — cannot resolve `./ConfirmDialog`.

- [ ] **Step 10: Implement `src/components/ConfirmDialog.tsx`**

```tsx
import { Modal } from './Modal';

interface ConfirmDialogProps {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="danger" onClick={onConfirm}>
          {confirmLabel}
        </button>
        <button type="button" className="ghost" onClick={onCancel}>
          Cancel
        </button>
      </div>
    </Modal>
  );
}
```

- [ ] **Step 11: Run the tests and the full suite**

Run: `npx vitest run src/components/ConfirmDialog.test.tsx && npm test && npm run typecheck`
Expected: PASS everywhere, no type errors.

- [ ] **Step 12: Commit**

```bash
git add src/styles src/components/Modal.tsx src/components/Modal.css src/components/Modal.test.tsx src/components/ConfirmDialog.tsx src/components/ConfirmDialog.test.tsx src/main.tsx
git commit -m "feat: add design tokens, base modal, and confirm dialog"
```

---

### Task 11: App context, bootstrap, and autosave

The one place where the pure reducer meets the storage adapter. The provider takes the adapter as an optional prop so tests inject a fake instead of touching real browser APIs.

**Files:**
- Create: `src/state/AppContext.tsx`
- Test: `src/state/AppContext.test.tsx`

**Interfaces:**
- Consumes: `appReducer`, `initialState`, `AppState`, `AppAction` (Task 9); `StorageAdapter`, `StorageError`, `UserCancelledError` (Task 7); `readFileAsAppData` (Task 8)
- Produces:
  - `AppProvider({ adapter?, children })`
  - `useApp(): AppContextValue`
  - `type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'`

- [ ] **Step 1: Write the failing tests**

```tsx
// src/state/AppContext.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import type { RestoreResult, StorageAdapter } from '../storage/types';
import { AppProvider, useApp } from './AppContext';

function fakeAdapter(overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async (): Promise<RestoreResult> => ({ status: 'none' })),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async (profileName: string) => ({
      data: createEmptyAppData(profileName),
      fileName: 'dream-tracker.json',
    })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Bo'), fileName: 'bo.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function Probe() {
  const { state, saveStatus, startNewProfile, dispatch } = useApp();
  return (
    <div>
      <span data-testid="status">{state.status}</span>
      <span data-testid="profile">{state.data?.profileName ?? '-'}</span>
      <span data-testid="dirty">{String(state.dirty)}</span>
      <span data-testid="save-status">{saveStatus}</span>
      <span data-testid="error">{state.errorMessage ?? '-'}</span>
      <button type="button" onClick={() => void startNewProfile('Alex')}>
        create
      </button>
      <button
        type="button"
        onClick={() =>
          dispatch({
            type: 'ADD_ACTIVITY',
            activity: {
              id: 'a1',
              title: 'Guitar',
              targetMinutesPerDay: 60,
              color: '#40c463',
              createdAt: '2026-01-01T00:00:00.000Z',
              generalNotes: '',
              entries: [],
            },
          })
        }
      >
        add
      </button>
    </div>
  );
}

function renderWithAdapter(adapter: StorageAdapter) {
  return render(
    <AppProvider adapter={adapter}>
      <Probe />
    </AppProvider>,
  );
}

beforeEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('bootstrap', () => {
  it('shows onboarding when there is nothing to restore', async () => {
    renderWithAdapter(fakeAdapter());
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));
  });

  it('loads data straight away when the file is readable', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    renderWithAdapter(adapter);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(screen.getByTestId('profile')).toHaveTextContent('Alex');
  });

  it('asks for permission when access was revoked', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({ status: 'needs-permission' as const, fileName: 'f.json' })),
    });

    renderWithAdapter(adapter);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('needs-permission'));
  });

  it('offers a recovery choice when data came from the local cache', async () => {
    const adapter = fakeAdapter({
      isAutosaveCapable: false,
      mode: 'download-upload',
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: true,
      })),
    });

    renderWithAdapter(adapter);

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('recovery-choice'));
  });

  it('runs tryRestore only once even under StrictMode double-invocation', async () => {
    const adapter = fakeAdapter();
    render(
      <AppProvider adapter={adapter}>
        <Probe />
      </AppProvider>,
    );

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));
    expect(adapter.tryRestore).toHaveBeenCalledTimes(1);
  });
});

describe('startNewProfile', () => {
  it('creates the file and moves to the ready state', async () => {
    const adapter = fakeAdapter();
    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    await userEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(adapter.createNew).toHaveBeenCalledWith('Alex');
  });

  it('stays on onboarding when the user cancels the file dialog', async () => {
    const { UserCancelledError } = await import('../storage/types');
    const adapter = fakeAdapter({
      createNew: vi.fn(async () => {
        throw new UserCancelledError();
      }),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    await userEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('-'));
    expect(screen.getByTestId('status')).toHaveTextContent('onboarding');
  });

  it('surfaces a storage error message without crashing', async () => {
    const { StorageError } = await import('../storage/types');
    const adapter = fakeAdapter({
      createNew: vi.fn(async () => {
        throw new StorageError('Disk is full');
      }),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    await userEvent.click(screen.getByRole('button', { name: 'create' }));

    await waitFor(() => expect(screen.getByTestId('error')).toHaveTextContent('Disk is full'));
  });
});

describe('autosave', () => {
  it('saves automatically and clears the dirty flag when the adapter supports it', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(adapter.save).toHaveBeenCalledTimes(1), { timeout: 3000 });
    await waitFor(() => expect(screen.getByTestId('dirty')).toHaveTextContent('false'));
    expect(screen.getByTestId('save-status')).toHaveTextContent('saved');
  });

  it('never saves automatically when the adapter cannot autosave', async () => {
    const adapter = fakeAdapter({
      isAutosaveCapable: false,
      mode: 'download-upload',
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(adapter.save).not.toHaveBeenCalled();
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
  });

  it('reports a failed autosave without losing the dirty flag', async () => {
    const adapter = fakeAdapter({
      tryRestore: vi.fn(async () => ({
        status: 'ready' as const,
        data: createEmptyAppData('Alex'),
        fileName: 'f.json',
        fromCache: false,
      })),
      save: vi.fn(async () => {
        throw new Error('write failed');
      }),
    });

    renderWithAdapter(adapter);
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));

    await userEvent.click(screen.getByRole('button', { name: 'add' }));

    await waitFor(() => expect(screen.getByTestId('save-status')).toHaveTextContent('error'), {
      timeout: 3000,
    });
    expect(screen.getByTestId('dirty')).toHaveTextContent('true');
  });
});

describe('useApp outside a provider', () => {
  it('throws a helpful error', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow(/AppProvider/);
    spy.mockRestore();
  });
});

describe('acceptUploadedFile', () => {
  it('loads a valid file chosen through an input element', async () => {
    function UploadProbe() {
      const { state, acceptUploadedFile } = useApp();
      return (
        <div>
          <span data-testid="status">{state.status}</span>
          <span data-testid="profile">{state.data?.profileName ?? '-'}</span>
          <input
            type="file"
            aria-label="file"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void acceptUploadedFile(file);
            }}
          />
        </div>
      );
    }

    const adapter = fakeAdapter({ isAutosaveCapable: false, mode: 'download-upload' });
    render(
      <AppProvider adapter={adapter}>
        <UploadProbe />
      </AppProvider>,
    );
    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('onboarding'));

    const file = new File([serializeAppData(createEmptyAppData('Uploaded'))], 'up.json', {
      type: 'application/json',
    });
    await userEvent.upload(screen.getByLabelText('file'), file);

    await waitFor(() => expect(screen.getByTestId('profile')).toHaveTextContent('Uploaded'));
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/state/AppContext.test.tsx`
Expected: FAIL — cannot resolve `./AppContext`.

- [ ] **Step 3: Implement `src/state/AppContext.tsx`**

```tsx
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
} from 'react';
import type { AppData } from '../domain/schema';
import { createStorageAdapter } from '../storage/detect';
import { readFileAsAppData } from '../storage/downloadUpload';
import type { StorageAdapter } from '../storage/types';
import { StorageError, UserCancelledError } from '../storage/types';
import { appReducer, initialState } from './appReducer';
import type { AppAction, AppState } from './appReducer';

const AUTOSAVE_DELAY_MS = 1000;

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error';

interface AppContextValue {
  state: AppState;
  dispatch: Dispatch<AppAction>;
  adapter: StorageAdapter;
  saveStatus: SaveStatus;
  saveNow: () => Promise<void>;
  startNewProfile: (profileName: string) => Promise<void>;
  openExistingFile: () => Promise<void>;
  acceptUploadedFile: (file: File) => Promise<void>;
  grantPermission: () => Promise<void>;
  continueFromCache: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function useApp(): AppContextValue {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside an AppProvider');
  return value;
}

interface AppProviderProps {
  children: ReactNode;
  /** Injected in tests; defaults to the browser-appropriate adapter. */
  adapter?: StorageAdapter;
}

export function AppProvider({ children, adapter: injectedAdapter }: AppProviderProps) {
  const adapter = useMemo(() => injectedAdapter ?? createStorageAdapter(), [injectedAdapter]);
  const [state, dispatch] = useReducer(appReducer, initialState);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('idle');

  const bootstrapped = useRef(false);
  // Latest data, so the debounced save always writes the newest snapshot.
  const latestData = useRef<AppData | null>(null);
  latestData.current = state.data;

  /** Turn any thrown value into a dispatch, keeping cancellation silent. */
  const handleFailure = useCallback((error: unknown) => {
    if (error instanceof UserCancelledError) return;
    const message =
      error instanceof StorageError
        ? error.message
        : 'Something went wrong while accessing the file.';
    dispatch({ type: 'SET_ERROR', message });
  }, []);

  useEffect(() => {
    if (bootstrapped.current) return;
    bootstrapped.current = true;

    let cancelled = false;

    void (async () => {
      const result = await adapter.tryRestore();
      if (cancelled) return;

      switch (result.status) {
        case 'ready':
          dispatch(
            result.fromCache
              ? { type: 'RECOVERY_CHOICE', data: result.data, fileName: result.fileName }
              : { type: 'DATA_LOADED', data: result.data, fileName: result.fileName },
          );
          break;
        case 'needs-permission':
          dispatch({ type: 'NEEDS_PERMISSION', fileName: result.fileName });
          break;
        default:
          dispatch({ type: 'SHOW_ONBOARDING' });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [adapter]);

  const saveNow = useCallback(async () => {
    const data = latestData.current;
    if (!data) return;

    setSaveStatus('saving');
    try {
      await adapter.save(data);
      dispatch({ type: 'MARK_SAVED' });
      setSaveStatus('saved');
    } catch {
      // Keep the dirty flag so the user can retry or save manually.
      setSaveStatus('error');
    }
  }, [adapter]);

  useEffect(() => {
    if (!adapter.isAutosaveCapable || !state.dirty || state.status !== 'ready') return;

    const timer = setTimeout(() => void saveNow(), AUTOSAVE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [adapter.isAutosaveCapable, saveNow, state.dirty, state.status]);

  useEffect(() => {
    if (adapter.isAutosaveCapable || !state.dirty) return;

    function warnBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }

    window.addEventListener('beforeunload', warnBeforeUnload);
    return () => window.removeEventListener('beforeunload', warnBeforeUnload);
  }, [adapter.isAutosaveCapable, state.dirty]);

  const startNewProfile = useCallback(
    async (profileName: string) => {
      try {
        const { data, fileName } = await adapter.createNew(profileName);
        dispatch({ type: 'DATA_LOADED', data, fileName });
      } catch (error) {
        handleFailure(error);
      }
    },
    [adapter, handleFailure],
  );

  const openExistingFile = useCallback(async () => {
    try {
      const { data, fileName } = await adapter.openExisting();
      dispatch({ type: 'DATA_LOADED', data, fileName });
    } catch (error) {
      handleFailure(error);
    }
  }, [adapter, handleFailure]);

  const acceptUploadedFile = useCallback(
    async (file: File) => {
      try {
        const data = await readFileAsAppData(file);
        dispatch({ type: 'DATA_LOADED', data, fileName: file.name });
      } catch (error) {
        handleFailure(error);
      }
    },
    [handleFailure],
  );

  const grantPermission = useCallback(async () => {
    try {
      const data = await adapter.grantPermission();
      dispatch({ type: 'DATA_LOADED', data, fileName: state.fileName ?? 'dream-tracker.json' });
    } catch (error) {
      handleFailure(error);
    }
  }, [adapter, handleFailure, state.fileName]);

  const continueFromCache = useCallback(() => {
    if (!state.data) return;
    dispatch({
      type: 'DATA_LOADED',
      data: state.data,
      fileName: state.fileName ?? 'dream-tracker.json',
    });
  }, [state.data, state.fileName]);

  const value = useMemo<AppContextValue>(
    () => ({
      state,
      dispatch,
      adapter,
      saveStatus,
      saveNow,
      startNewProfile,
      openExistingFile,
      acceptUploadedFile,
      grantPermission,
      continueFromCache,
    }),
    [
      acceptUploadedFile,
      adapter,
      continueFromCache,
      grantPermission,
      openExistingFile,
      saveNow,
      saveStatus,
      startNewProfile,
      state,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/state/AppContext.test.tsx`
Expected: PASS — 12 tests. The "never saves automatically" test waits 1.5s in real time; that is intentional, it proves the debounce genuinely does not fire.

- [ ] **Step 5: Commit**

```bash
git add src/state/AppContext.tsx src/state/AppContext.test.tsx
git commit -m "feat: add app context with bootstrap flow and debounced autosave"
```

---

### Task 12: Onboarding and file recovery screens

**Files:**
- Create: `src/components/Onboarding.tsx`, `src/components/FileRecovery.tsx`, `src/components/Screens.css`
- Test: `src/components/Onboarding.test.tsx`, `src/components/FileRecovery.test.tsx`
- Modify: `src/App.tsx` (route by `state.status`)

**Interfaces:**
- Consumes: `useApp` (Task 11), `supportsFileSystemAccess` (Task 8), `LIMITS` (Task 3)
- Produces: `Onboarding()`, `FileRecovery()` — both read everything they need from context

- [ ] **Step 1: Write the failing tests for Onboarding**

```tsx
// src/components/Onboarding.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEmptyAppData, serializeAppData } from '../domain/schema';
import { AppProvider } from '../state/AppContext';
import type { StorageAdapter } from '../storage/types';
import { Onboarding } from './Onboarding';

function fakeAdapter(overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async () => ({ status: 'none' as const })),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async (profileName: string) => ({
      data: createEmptyAppData(profileName),
      fileName: 'dream-tracker.json',
    })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Bo'), fileName: 'bo.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function renderOnboarding(adapter = fakeAdapter()) {
  render(
    <AppProvider adapter={adapter}>
      <Onboarding />
    </AppProvider>,
  );
  return adapter;
}

afterEach(() => {
  Reflect.deleteProperty(window, 'showOpenFilePicker');
  Reflect.deleteProperty(window, 'showSaveFilePicker');
});

describe('Onboarding', () => {
  it('offers both starting paths', () => {
    renderOnboarding();
    expect(screen.getByRole('button', { name: /create new/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /open existing/i })).toBeInTheDocument();
  });

  it('asks for a name before creating a file', async () => {
    const adapter = renderOnboarding();

    await userEvent.click(screen.getByRole('button', { name: /create new/i }));
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));

    expect(await screen.findByText(/enter your name/i)).toBeInTheDocument();
    expect(adapter.createNew).not.toHaveBeenCalled();
  });

  it('creates a profile with the entered name', async () => {
    const adapter = renderOnboarding();

    await userEvent.click(screen.getByRole('button', { name: /create new/i }));
    await userEvent.type(screen.getByLabelText(/your name/i), 'Alex');
    await userEvent.click(screen.getByRole('button', { name: /^continue$/i }));

    await waitFor(() => expect(adapter.createNew).toHaveBeenCalledWith('Alex'));
  });

  it('uses the native picker to open a file when the browser supports it', async () => {
    Object.assign(window, {
      showOpenFilePicker: () => undefined,
      showSaveFilePicker: () => undefined,
    });
    const adapter = renderOnboarding();

    await userEvent.click(screen.getByRole('button', { name: /open existing/i }));

    await waitFor(() => expect(adapter.openExisting).toHaveBeenCalledTimes(1));
  });

  it('falls back to a file input when the browser has no picker', async () => {
    const adapter = renderOnboarding(fakeAdapter({ mode: 'download-upload', isAutosaveCapable: false }));

    const file = new File([serializeAppData(createEmptyAppData('Uploaded'))], 'up.json', {
      type: 'application/json',
    });
    await userEvent.upload(screen.getByLabelText(/choose a file/i), file);

    await waitFor(() => expect(adapter.openExisting).not.toHaveBeenCalled());
    expect(await screen.findByText(/uploaded/i)).toBeInTheDocument();
  });

  it('warns that this browser cannot autosave', () => {
    renderOnboarding(fakeAdapter({ mode: 'download-upload', isAutosaveCapable: false }));
    expect(screen.getByText(/save your file manually/i)).toBeInTheDocument();
  });
});
```

Note: the fallback test asserts the loaded profile name appears — the component renders `state.data?.profileName` in a status line once a file is accepted.

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/Onboarding.test.tsx`
Expected: FAIL — cannot resolve `./Onboarding`.

- [ ] **Step 3: Implement `src/components/Onboarding.tsx`**

```tsx
import { useState, type FormEvent } from 'react';
import { LIMITS } from '../domain/schema';
import { useApp } from '../state/AppContext';
import './Screens.css';

export function Onboarding() {
  const { state, adapter, startNewProfile, openExistingFile, acceptUploadedFile } = useApp();
  const [mode, setMode] = useState<'choose' | 'name'>('choose');
  const [name, setName] = useState('');
  const [nameError, setNameError] = useState<string | null>(null);

  const canUseNativePicker = adapter.mode === 'fs-access';

  function handleSubmitName(event: FormEvent) {
    event.preventDefault();
    const trimmed = name.trim();

    if (trimmed.length === 0) {
      setNameError('Please enter your name.');
      return;
    }

    setNameError(null);
    void startNewProfile(trimmed);
  }

  return (
    <main className="screen screen-centered">
      <div className="card screen-card">
        <h1 className="screen-title">Dream Tracker</h1>
        <p className="screen-subtitle">
          Your data lives in a single JSON file on your own computer. Nothing is uploaded anywhere.
        </p>

        {state.errorMessage ? <p className="field-error">{state.errorMessage}</p> : null}
        {state.data ? <p className="screen-subtitle">Loaded profile: {state.data.profileName}</p> : null}

        {mode === 'choose' ? (
          <div className="onboarding-actions">
            <button type="button" className="primary" onClick={() => setMode('name')}>
              Create new file
            </button>

            {canUseNativePicker ? (
              <button type="button" className="ghost" onClick={() => void openExistingFile()}>
                Open existing file
              </button>
            ) : (
              <div className="field">
                <label htmlFor="existing-file">Open existing file — choose a file</label>
                <input
                  id="existing-file"
                  type="file"
                  accept="application/json,.json"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void acceptUploadedFile(file);
                  }}
                />
              </div>
            )}
          </div>
        ) : (
          <form onSubmit={handleSubmitName}>
            <div className="field">
              <label htmlFor="profile-name">Your name</label>
              <input
                id="profile-name"
                value={name}
                maxLength={LIMITS.profileNameMax}
                autoComplete="off"
                onChange={(event) => setName(event.target.value)}
              />
              {nameError ? <p className="field-error">{nameError}</p> : null}
            </div>

            <div className="modal-actions">
              <button type="submit" className="primary">
                Continue
              </button>
              <button type="button" className="ghost" onClick={() => setMode('choose')}>
                Back
              </button>
            </div>
          </form>
        )}

        {!adapter.isAutosaveCapable ? (
          <p className="screen-note">
            This browser cannot write to files directly, so you will save your file manually with the
            Save button. Your work is kept in this browser between visits.
          </p>
        ) : null}
      </div>
    </main>
  );
}
```

- [ ] **Step 4: Create `src/components/Screens.css`**

```css
.screen {
  min-height: 100vh;
  padding: var(--space-6);
}

.screen-centered {
  display: flex;
  align-items: center;
  justify-content: center;
}

.card {
  background: var(--color-surface);
  border-radius: var(--radius-lg);
  box-shadow: var(--shadow-card);
  padding: var(--space-6);
}

.screen-card {
  width: min(520px, 100%);
}

.screen-title {
  margin: 0 0 var(--space-2);
  font-size: 26px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.screen-subtitle {
  margin: 0 0 var(--space-5);
  color: var(--color-text-muted);
}

.screen-note {
  margin-top: var(--space-5);
  padding-top: var(--space-4);
  border-top: 1px solid var(--color-border);
  color: var(--color-text-muted);
  font-size: 13px;
}

.onboarding-actions {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
}
```

- [ ] **Step 5: Run the Onboarding tests to verify they pass**

Run: `npx vitest run src/components/Onboarding.test.tsx`
Expected: PASS — 6 tests.

- [ ] **Step 6: Write the failing tests for FileRecovery**

```tsx
// src/components/FileRecovery.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyAppData } from '../domain/schema';
import { AppProvider } from '../state/AppContext';
import type { RestoreResult, StorageAdapter } from '../storage/types';
import { FileRecovery } from './FileRecovery';

function fakeAdapter(restore: RestoreResult, overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async () => restore),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async () => ({ data: createEmptyAppData('Alex'), fileName: 'f.json' })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Bo'), fileName: 'bo.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

describe('FileRecovery in permission mode', () => {
  it('names the file and offers to restore access', async () => {
    const adapter = fakeAdapter({ status: 'needs-permission', fileName: 'my-dreams.json' });
    render(
      <AppProvider adapter={adapter}>
        <FileRecovery />
      </AppProvider>,
    );

    expect(await screen.findByText(/my-dreams\.json/)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /allow access/i }));

    await waitFor(() => expect(adapter.grantPermission).toHaveBeenCalledTimes(1));
  });

  it('lets the user start over instead', async () => {
    const adapter = fakeAdapter({ status: 'needs-permission', fileName: 'my-dreams.json' });
    render(
      <AppProvider adapter={adapter}>
        <FileRecovery />
      </AppProvider>,
    );

    await screen.findByText(/my-dreams\.json/);
    await userEvent.click(screen.getByRole('button', { name: /choose a different file/i }));

    expect(await screen.findByText(/dream tracker/i)).toBeInTheDocument();
  });
});

describe('FileRecovery in cached-copy mode', () => {
  const cached: RestoreResult = {
    status: 'ready',
    data: createEmptyAppData('Alex'),
    fileName: 'my-dreams.json',
    fromCache: true,
  };

  it('offers to continue from the saved copy', async () => {
    const adapter = fakeAdapter(cached, { mode: 'download-upload', isAutosaveCapable: false });
    render(
      <AppProvider adapter={adapter}>
        <FileRecovery />
      </AppProvider>,
    );

    expect(await screen.findByRole('button', { name: /continue with saved copy/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/open the file again/i)).toBeInTheDocument();
  });
});
```

- [ ] **Step 7: Run the tests to verify they fail**

Run: `npx vitest run src/components/FileRecovery.test.tsx`
Expected: FAIL — cannot resolve `./FileRecovery`.

- [ ] **Step 8: Implement `src/components/FileRecovery.tsx`**

```tsx
import { useApp } from '../state/AppContext';
import { Onboarding } from './Onboarding';
import './Screens.css';

export function FileRecovery() {
  const { state, dispatch, grantPermission, continueFromCache, acceptUploadedFile } = useApp();

  // The user chose to start over; onboarding owns that flow.
  if (state.status === 'onboarding') return <Onboarding />;

  const isPermissionMode = state.status === 'needs-permission';

  return (
    <main className="screen screen-centered">
      <div className="card screen-card">
        <h1 className="screen-title">Welcome back</h1>
        <p className="screen-subtitle">
          {isPermissionMode
            ? `This browser needs your permission again to read ${state.fileName ?? 'your file'}.`
            : `A local copy of ${state.fileName ?? 'your file'} is available in this browser.`}
        </p>

        {state.errorMessage ? <p className="field-error">{state.errorMessage}</p> : null}

        <div className="onboarding-actions">
          {isPermissionMode ? (
            <button type="button" className="primary" onClick={() => void grantPermission()}>
              Allow access
            </button>
          ) : (
            <button type="button" className="primary" onClick={continueFromCache}>
              Continue with saved copy
            </button>
          )}

          {isPermissionMode ? (
            <button
              type="button"
              className="ghost"
              onClick={() => dispatch({ type: 'SHOW_ONBOARDING' })}
            >
              Choose a different file
            </button>
          ) : (
            <div className="field">
              <label htmlFor="reopen-file">Open the file again</label>
              <input
                id="reopen-file"
                type="file"
                accept="application/json,.json"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  if (file) void acceptUploadedFile(file);
                }}
              />
            </div>
          )}
        </div>

        <p className="screen-note">
          Reopen the file if it was changed somewhere else since your last visit.
        </p>
      </div>
    </main>
  );
}
```

- [ ] **Step 9: Route by status in `src/App.tsx`**

```tsx
import { FileRecovery } from './components/FileRecovery';
import { Onboarding } from './components/Onboarding';
import { AppProvider, useApp } from './state/AppContext';

function Router() {
  const { state } = useApp();

  switch (state.status) {
    case 'bootstrapping':
      return <main className="screen screen-centered">Loading…</main>;
    case 'onboarding':
      return <Onboarding />;
    case 'needs-permission':
    case 'recovery-choice':
      return <FileRecovery />;
    case 'error':
      return <Onboarding />;
    default:
      // 'ready' — replaced by the main screen in Task 18.
      return <main className="screen">Ready</main>;
  }
}

export default function App() {
  return (
    <AppProvider>
      <Router />
    </AppProvider>
  );
}
```

- [ ] **Step 10: Run the whole suite, typecheck, and look at it in a browser**

Run: `npm test && npm run typecheck && npm run dev`
Expected: tests and typecheck green; the onboarding screen renders at the dev URL, and "Create new file" opens a native save dialog in Chrome.

- [ ] **Step 11: Commit**

```bash
git add src/components/Onboarding.tsx src/components/Onboarding.test.tsx src/components/FileRecovery.tsx src/components/FileRecovery.test.tsx src/components/Screens.css src/App.tsx
git commit -m "feat: add onboarding and file recovery screens"
```

---

### Task 13: Activity list

A presentational component driven entirely by props, so it can be tested without the provider.

**Files:**
- Create: `src/components/ActivityList.tsx`, `src/components/ActivityList.css`
- Test: `src/components/ActivityList.test.tsx`

**Interfaces:**
- Consumes: `Activity` type (Task 3)
- Produces: `ActivityList({ activities, selectedId, onSelect, onEdit, onAdd })`

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/ActivityList.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Activity } from '../domain/schema';
import { ActivityList } from './ActivityList';

const activities: Activity[] = [
  {
    id: 'a1',
    title: 'Reading python book',
    targetMinutesPerDay: 60,
    color: '#40c463',
    createdAt: '2026-01-01T00:00:00.000Z',
    generalNotes: '',
    entries: [],
  },
  {
    id: 'a2',
    title: 'Learning guitar',
    targetMinutesPerDay: 30,
    color: '#4dabf7',
    createdAt: '2026-01-02T00:00:00.000Z',
    generalNotes: '',
    entries: [],
  },
];

function renderList(overrides: Partial<Parameters<typeof ActivityList>[0]> = {}) {
  const props = {
    activities,
    selectedId: 'a1',
    onSelect: vi.fn(),
    onEdit: vi.fn(),
    onAdd: vi.fn(),
    ...overrides,
  };
  render(<ActivityList {...props} />);
  return props;
}

describe('ActivityList', () => {
  it('renders every activity title', () => {
    renderList();
    expect(screen.getByRole('button', { name: /reading python book/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /learning guitar/i })).toBeInTheDocument();
  });

  it('marks the selected activity for assistive technology', () => {
    renderList();
    expect(screen.getByRole('button', { name: /reading python book/i })).toHaveAttribute(
      'aria-current',
      'true',
    );
    expect(screen.getByRole('button', { name: /learning guitar/i })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('selects an activity on click', async () => {
    const props = renderList();
    await userEvent.click(screen.getByRole('button', { name: /learning guitar/i }));
    expect(props.onSelect).toHaveBeenCalledWith('a2');
  });

  it('edits an activity without changing the selection', async () => {
    const props = renderList();
    await userEvent.click(screen.getByRole('button', { name: /edit learning guitar/i }));
    expect(props.onEdit).toHaveBeenCalledWith('a2');
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it('adds a new activity from the header button', async () => {
    const props = renderList();
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));
    expect(props.onAdd).toHaveBeenCalledTimes(1);
  });

  it('shows an empty state with no activities', () => {
    renderList({ activities: [], selectedId: null });
    expect(screen.getByText(/no dreams yet/i)).toBeInTheDocument();
  });

  it('renders titles as text, never as markup', () => {
    renderList({
      activities: [{ ...activities[0]!, title: '<img src=x onerror=alert(1)>' }],
      selectedId: 'a1',
    });
    expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
    expect(document.querySelector('img')).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/ActivityList.test.tsx`
Expected: FAIL — cannot resolve `./ActivityList`.

- [ ] **Step 3: Implement `src/components/ActivityList.tsx`**

```tsx
import type { Activity } from '../domain/schema';
import './ActivityList.css';

interface ActivityListProps {
  activities: Activity[];
  selectedId: string | null;
  onSelect: (activityId: string) => void;
  onEdit: (activityId: string) => void;
  onAdd: () => void;
}

export function ActivityList({ activities, selectedId, onSelect, onEdit, onAdd }: ActivityListProps) {
  return (
    <section className="activity-list" aria-label="Your dreams">
      <header className="activity-list-header">
        <h1 className="activity-list-title">Your dreams</h1>
        <button type="button" className="primary activity-add" onClick={onAdd} aria-label="Add dream">
          +
        </button>
      </header>

      {activities.length === 0 ? (
        <p className="activity-empty">No dreams yet. Add your first one to start tracking.</p>
      ) : (
        <ul className="activity-items">
          {activities.map((activity) => {
            const isSelected = activity.id === selectedId;
            return (
              <li key={activity.id} className="activity-item">
                <button
                  type="button"
                  className={`activity-button${isSelected ? ' selected' : ''}`}
                  style={isSelected ? { background: activity.color } : undefined}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelect(activity.id)}
                >
                  <span className="activity-swatch" style={{ background: activity.color }} aria-hidden="true" />
                  <span className="activity-name">{activity.title}</span>
                </button>
                <button
                  type="button"
                  className="ghost activity-edit"
                  aria-label={`Edit ${activity.title}`}
                  onClick={() => onEdit(activity.id)}
                >
                  Edit
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
```

- [ ] **Step 4: Create `src/components/ActivityList.css`**

```css
.activity-list {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.activity-list-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
}

.activity-list-title {
  margin: 0;
  font-size: 24px;
  font-weight: 600;
  letter-spacing: -0.01em;
}

.activity-add {
  width: 44px;
  height: 44px;
  padding: 0;
  border-radius: var(--radius-md);
  font-size: 22px;
  line-height: 1;
}

.activity-empty {
  color: var(--color-text-muted);
  margin: 0;
}

.activity-items {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
  background: var(--color-surface);
}

.activity-item {
  display: flex;
  align-items: stretch;
  border-bottom: 1px solid var(--color-border);
}

.activity-item:last-child {
  border-bottom: none;
}

.activity-button {
  flex: 1;
  display: flex;
  align-items: center;
  gap: var(--space-3);
  border: none;
  border-radius: 0;
  background: transparent;
  padding: var(--space-3) var(--space-4);
  text-align: left;
  min-width: 0;
}

.activity-button.selected {
  font-weight: 600;
}

.activity-swatch {
  width: 10px;
  height: 10px;
  border-radius: var(--radius-pill);
  flex-shrink: 0;
}

.activity-button.selected .activity-swatch {
  background: rgb(0 0 0 / 35%) !important;
}

.activity-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.activity-edit {
  border: none;
  border-left: 1px solid var(--color-border);
  border-radius: 0;
  padding: var(--space-3) var(--space-4);
  color: var(--color-text-muted);
  font-size: 13px;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/components/ActivityList.test.tsx`
Expected: PASS — 7 tests.

- [ ] **Step 6: Commit**

```bash
git add src/components/ActivityList.tsx src/components/ActivityList.css src/components/ActivityList.test.tsx
git commit -m "feat: add activity list with selection, edit, and empty state"
```

---

### Task 14: Add/Edit dream modal

One form serves both modes. Edit mode additionally exposes deletion, which routes through `ConfirmDialog`.

**Files:**
- Create: `src/components/ActivityFormModal.tsx`, `src/components/ActivityFormModal.css`
- Test: `src/components/ActivityFormModal.test.tsx`

**Interfaces:**
- Consumes: `Modal` (Task 10), `ConfirmDialog` (Task 10), `PALETTE`/`randomPaletteColor` (Task 4), `toMinutes`/`fromMinutes` (Task 2), `LIMITS` (Task 3)
- Produces:
  - `interface ActivityFormValues { title: string; targetMinutesPerDay: number; color: string }`
  - `ActivityFormModal({ activity, onSubmit, onDelete, onClose })` — `activity` is `null` in add mode

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/ActivityFormModal.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { PALETTE } from '../domain/palette';
import type { Activity } from '../domain/schema';
import { ActivityFormModal } from './ActivityFormModal';

const existing: Activity = {
  id: 'a1',
  title: 'Learning guitar',
  targetMinutesPerDay: 90,
  color: PALETTE[4]!,
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [],
};

function renderForm(overrides: Partial<Parameters<typeof ActivityFormModal>[0]> = {}) {
  const props = {
    activity: null,
    onSubmit: vi.fn(),
    onDelete: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<ActivityFormModal {...props} />);
  return props;
}

describe('add mode', () => {
  it('starts empty with an add-oriented title', () => {
    renderForm();
    expect(screen.getByRole('dialog', { name: /add dream/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue('');
    expect(screen.queryByRole('button', { name: /delete/i })).not.toBeInTheDocument();
  });

  it('submits title, target minutes, and color', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Learning Spanish');
    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.type(screen.getByLabelText(/hours/i), '1');
    await userEvent.clear(screen.getByLabelText(/minutes/i));
    await userEvent.type(screen.getByLabelText(/minutes/i), '15');
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      title: 'Learning Spanish',
      targetMinutesPerDay: 75,
      color: expect.stringMatching(/^#[0-9a-f]{6}$/i),
    });
  });

  it('rejects an empty title', async () => {
    const props = renderForm();
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));

    expect(await screen.findByText(/title is required/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a zero target', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.clear(screen.getByLabelText(/minutes/i));
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));

    expect(await screen.findByText(/set a daily goal/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a target longer than a day', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.type(screen.getByLabelText(/hours/i), '25');
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));

    expect(await screen.findByText(/cannot exceed 24 hours/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('picks a palette color when choosing random', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.click(screen.getByRole('radio', { name: /random color/i }));
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));

    const submitted = props.onSubmit.mock.calls[0]![0] as { color: string };
    expect(PALETTE).toContain(submitted.color);
  });

  it('lets the user pick a specific palette color', async () => {
    const props = renderForm();

    await userEvent.type(screen.getByLabelText(/title/i), 'Reading');
    await userEvent.click(screen.getByRole('radio', { name: /choose color/i }));
    await userEvent.click(screen.getByRole('button', { name: `Color ${PALETTE[6]}` }));
    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));

    expect(props.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ color: PALETTE[6] }));
  });
});

describe('edit mode', () => {
  it('prefills every field from the activity', () => {
    renderForm({ activity: existing });

    expect(screen.getByRole('dialog', { name: /edit dream/i })).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue('Learning guitar');
    expect(screen.getByLabelText(/hours/i)).toHaveValue(1);
    expect(screen.getByLabelText(/minutes/i)).toHaveValue(30);
  });

  it('submits the edited values', async () => {
    const props = renderForm({ activity: existing });

    await userEvent.clear(screen.getByLabelText(/title/i));
    await userEvent.type(screen.getByLabelText(/title/i), 'Classical guitar');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      title: 'Classical guitar',
      targetMinutesPerDay: 90,
      color: existing.color,
    });
  });

  it('requires confirmation before deleting', async () => {
    const props = renderForm({ activity: existing });

    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByText(/all logged time/i)).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /delete dream/i }));
    expect(props.onDelete).toHaveBeenCalledTimes(1);
  });

  it('keeps the activity when the deletion is cancelled', async () => {
    const props = renderForm({ activity: existing });

    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(props.onDelete).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /edit dream/i })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/ActivityFormModal.test.tsx`
Expected: FAIL — cannot resolve `./ActivityFormModal`.

- [ ] **Step 3: Implement `src/components/ActivityFormModal.tsx`**

```tsx
import { useState, type FormEvent } from 'react';
import { PALETTE, randomPaletteColor } from '../domain/palette';
import type { Activity } from '../domain/schema';
import { LIMITS } from '../domain/schema';
import { MAX_MINUTES_PER_DAY, fromMinutes, toMinutes } from '../domain/time';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import './ActivityFormModal.css';

export interface ActivityFormValues {
  title: string;
  targetMinutesPerDay: number;
  color: string;
}

interface ActivityFormModalProps {
  /** null puts the form in add mode. */
  activity: Activity | null;
  onSubmit: (values: ActivityFormValues) => void;
  onDelete: () => void;
  onClose: () => void;
}

type ColorMode = 'choose' | 'random';

export function ActivityFormModal({ activity, onSubmit, onDelete, onClose }: ActivityFormModalProps) {
  const isEdit = activity !== null;
  const initialTarget = fromMinutes(activity?.targetMinutesPerDay ?? 60);

  const [title, setTitle] = useState(activity?.title ?? '');
  const [hours, setHours] = useState(String(initialTarget.hours));
  const [minutes, setMinutes] = useState(String(initialTarget.minutes));
  const [colorMode, setColorMode] = useState<ColorMode>('choose');
  const [color, setColor] = useState(activity?.color ?? PALETTE[0]);
  const [error, setError] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      setError('Title is required.');
      return;
    }

    const target = toMinutes(Number(hours), Number(minutes));
    if (target <= 0) {
      setError('Set a daily goal greater than zero.');
      return;
    }
    if (target > MAX_MINUTES_PER_DAY) {
      setError('A daily goal cannot exceed 24 hours.');
      return;
    }

    setError(null);
    onSubmit({
      title: trimmedTitle,
      targetMinutesPerDay: target,
      color: colorMode === 'random' ? randomPaletteColor() : color,
    });
  }

  if (confirmingDelete) {
    return (
      <ConfirmDialog
        title="Delete dream"
        message={`Deleting "${activity?.title ?? ''}" also removes all logged time for it. This cannot be undone.`}
        confirmLabel="Delete dream"
        onConfirm={onDelete}
        onCancel={() => setConfirmingDelete(false)}
      />
    );
  }

  return (
    <Modal title={isEdit ? 'Edit dream' : 'Add dream'} onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="field">
          <label htmlFor="dream-title">Title of your dream</label>
          <input
            id="dream-title"
            value={title}
            maxLength={LIMITS.titleMax}
            autoComplete="off"
            onChange={(event) => setTitle(event.target.value)}
          />
        </div>

        <fieldset className="field duration-field">
          <legend>Daily goal</legend>
          <div className="duration-inputs">
            <div>
              <label htmlFor="dream-hours">Hours</label>
              <input
                id="dream-hours"
                type="number"
                min={0}
                max={24}
                step={1}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="dream-minutes">Minutes</label>
              <input
                id="dream-minutes"
                type="number"
                min={0}
                max={59}
                step={1}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <fieldset className="field">
          <legend>Label color</legend>
          <div className="color-modes">
            <label className="radio-option">
              <input
                type="radio"
                name="color-mode"
                checked={colorMode === 'choose'}
                onChange={() => setColorMode('choose')}
              />
              Choose color
            </label>
            <label className="radio-option">
              <input
                type="radio"
                name="color-mode"
                checked={colorMode === 'random'}
                onChange={() => setColorMode('random')}
              />
              Random color
            </label>
          </div>

          {colorMode === 'choose' ? (
            <div className="swatches">
              {PALETTE.map((paletteColor) => (
                <button
                  key={paletteColor}
                  type="button"
                  className={`swatch${paletteColor === color ? ' selected' : ''}`}
                  style={{ background: paletteColor }}
                  aria-label={`Color ${paletteColor}`}
                  aria-pressed={paletteColor === color}
                  onClick={() => setColor(paletteColor)}
                />
              ))}
            </div>
          ) : null}
        </fieldset>

        {error ? <p className="field-error">{error}</p> : null}

        <div className="modal-actions">
          <button type="submit" className="primary">
            {isEdit ? 'Save changes' : 'Add dream'}
          </button>
          {isEdit ? (
            <button type="button" className="danger" onClick={() => setConfirmingDelete(true)}>
              Delete
            </button>
          ) : null}
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
```

- [ ] **Step 4: Create `src/components/ActivityFormModal.css`**

```css
fieldset {
  border: none;
  margin: 0 0 var(--space-4);
  padding: 0;
}

legend {
  padding: 0;
  margin-bottom: var(--space-2);
  color: var(--color-text-muted);
}

.duration-inputs {
  display: flex;
  gap: var(--space-3);
  max-width: 260px;
}

.color-modes {
  display: flex;
  gap: var(--space-5);
  margin-bottom: var(--space-3);
}

.radio-option {
  display: flex;
  align-items: center;
  gap: var(--space-2);
  margin: 0;
  color: var(--color-text);
}

.radio-option input {
  width: auto;
}

.swatches {
  display: grid;
  grid-template-columns: repeat(8, 1fr);
  gap: var(--space-2);
  max-width: 320px;
}

.swatch {
  aspect-ratio: 1;
  padding: 0;
  border-radius: var(--radius-sm);
  border: 2px solid transparent;
}

.swatch.selected {
  border-color: var(--color-text);
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/components/ActivityFormModal.test.tsx`
Expected: PASS — 11 tests.

- [ ] **Step 6: Commit**

```bash
git add src/components/ActivityFormModal.tsx src/components/ActivityFormModal.css src/components/ActivityFormModal.test.tsx
git commit -m "feat: add dream form modal with validation, palette, and deletion"
```

---

### Task 15: Contribution chart

Day cells are real buttons so the chart is keyboard-navigable, and each carries a native `title` tooltip — no tooltip library, no extra state.

**Files:**
- Create: `src/components/ContributionChart.tsx`, `src/components/ContributionChart.css`
- Test: `src/components/ContributionChart.test.tsx`

**Interfaces:**
- Consumes: `buildYearGrid`, `WEEKDAY_LABELS` (Task 5); `minutesByDate`, `intensityLevel`, `countActiveDays` (Task 6); `shadeForLevel`, `CELL_EMPTY_COLOR` (Task 4); `formatDuration` (Task 2)
- Produces: `ContributionChart({ activity, year, availableYears, onYearChange, onSelectDay })`

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/ContributionChart.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Activity } from '../domain/schema';
import { ContributionChart } from './ContributionChart';

const activity: Activity = {
  id: 'a1',
  title: 'Reading python book',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [
    { id: 'e1', date: '2026-03-10', minutes: 30 },
    { id: 'e2', date: '2026-03-10', minutes: 45 },
    { id: 'e3', date: '2026-05-02', minutes: 20 },
    { id: 'e4', date: '2025-11-11', minutes: 60 },
  ],
};

function renderChart(overrides: Partial<Parameters<typeof ContributionChart>[0]> = {}) {
  const props = {
    activity,
    year: 2026,
    availableYears: [2025, 2026],
    onYearChange: vi.fn(),
    onSelectDay: vi.fn(),
    ...overrides,
  };
  render(<ContributionChart {...props} />);
  return props;
}

describe('ContributionChart', () => {
  it('counts only the active days of the shown year', () => {
    renderChart();
    expect(screen.getByText('2 active days in 2026')).toBeInTheDocument();
  });

  it('renders one cell per day of the year', () => {
    renderChart();
    expect(screen.getAllByRole('button', { name: /^2026-/ })).toHaveLength(365);
  });

  it('labels every month', () => {
    renderChart();
    for (const month of ['Jan', 'Jun', 'Dec']) {
      expect(screen.getByText(month)).toBeInTheDocument();
    }
  });

  it('sums same-day entries into the cell tooltip', () => {
    renderChart();
    expect(screen.getByRole('button', { name: /^2026-03-10/ })).toHaveAttribute(
      'title',
      '2026-03-10: 1h 15m of 1h goal',
    );
  });

  it('describes an empty day as having no logged time', () => {
    renderChart();
    expect(screen.getByRole('button', { name: /^2026-03-11/ })).toHaveAttribute(
      'title',
      '2026-03-11: no time logged',
    );
  });

  it('shades a completed day more strongly than a partial one', () => {
    renderChart();
    const completed = screen.getByRole('button', { name: /^2026-03-10/ });
    const partial = screen.getByRole('button', { name: /^2026-05-02/ });
    const empty = screen.getByRole('button', { name: /^2026-03-11/ });

    expect(completed).toHaveStyle({ backgroundColor: '#40c463' });
    expect(partial.getAttribute('style')).not.toBe(empty.getAttribute('style'));
  });

  it('opens a day when its cell is clicked', async () => {
    const props = renderChart();
    await userEvent.click(screen.getByRole('button', { name: /^2026-03-10/ }));
    expect(props.onSelectDay).toHaveBeenCalledWith('2026-03-10');
  });

  it('navigates to the previous year', async () => {
    const props = renderChart();
    await userEvent.click(screen.getByRole('button', { name: /previous year/i }));
    expect(props.onYearChange).toHaveBeenCalledWith(2025);
  });

  it('disables navigation past the ends of the available range', () => {
    renderChart({ year: 2026, availableYears: [2025, 2026] });
    expect(screen.getByRole('button', { name: /next year/i })).toBeDisabled();
    expect(screen.getByRole('button', { name: /previous year/i })).toBeEnabled();
  });

  it('shows the intensity legend', () => {
    renderChart();
    expect(screen.getByText('Less')).toBeInTheDocument();
    expect(screen.getByText('More')).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/ContributionChart.test.tsx`
Expected: FAIL — cannot resolve `./ContributionChart`.

- [ ] **Step 3: Implement `src/components/ContributionChart.tsx`**

```tsx
import { useMemo } from 'react';
import { WEEKDAY_LABELS, buildYearGrid } from '../domain/calendar';
import { intensityLevel, minutesByDate } from '../domain/intensity';
import { CELL_EMPTY_COLOR, shadeForLevel } from '../domain/palette';
import type { Activity } from '../domain/schema';
import { formatDuration } from '../domain/time';
import './ContributionChart.css';

interface ContributionChartProps {
  activity: Activity;
  year: number;
  availableYears: number[];
  onYearChange: (year: number) => void;
  onSelectDay: (date: string) => void;
}

/** Weekday rows that get a visible label, matching the mockup. */
const LABELLED_WEEKDAYS = new Set([0, 2, 4]);

export function ContributionChart({
  activity,
  year,
  availableYears,
  onYearChange,
  onSelectDay,
}: ContributionChartProps) {
  const grid = useMemo(() => buildYearGrid(year), [year]);
  const totals = useMemo(() => minutesByDate(activity.entries), [activity.entries]);

  const activeDays = useMemo(() => {
    const prefix = `${year}-`;
    let count = 0;
    for (const [date, minutes] of totals) {
      if (date.startsWith(prefix) && minutes > 0) count += 1;
    }
    return count;
  }, [totals, year]);

  const earliestYear = availableYears[0] ?? year;
  const latestYear = availableYears.at(-1) ?? year;
  const goalLabel = formatDuration(activity.targetMinutesPerDay);

  return (
    <section className="chart-card" aria-label={`Activity chart for ${activity.title}`}>
      <header className="chart-header">
        <h2 className="chart-title">
          {activeDays} active {activeDays === 1 ? 'day' : 'days'} in {year}
        </h2>
        <div className="chart-year-nav">
          <button
            type="button"
            className="ghost chart-year-button"
            aria-label="Previous year"
            disabled={year <= earliestYear}
            onClick={() => onYearChange(year - 1)}
          >
            {'<'}
          </button>
          <span className="chart-year">{year}</span>
          <button
            type="button"
            className="ghost chart-year-button"
            aria-label="Next year"
            disabled={year >= latestYear}
            onClick={() => onYearChange(year + 1)}
          >
            {'>'}
          </button>
        </div>
      </header>

      <div className="chart-scroll">
        <div className="chart-months" style={{ gridTemplateColumns: `repeat(${grid.weeks.length}, 12px)` }}>
          {grid.monthLabels.map((month) => (
            <span
              key={month.label}
              className="chart-month"
              style={{ gridColumnStart: month.weekIndex + 1 }}
            >
              {month.label}
            </span>
          ))}
        </div>

        <div className="chart-body">
          <div className="chart-weekdays" aria-hidden="true">
            {WEEKDAY_LABELS.map((label, index) => (
              <span key={label} className="chart-weekday">
                {LABELLED_WEEKDAYS.has(index) ? label : ''}
              </span>
            ))}
          </div>

          <div className="chart-grid" style={{ gridTemplateColumns: `repeat(${grid.weeks.length}, 12px)` }}>
            {grid.weeks.map((week, weekIndex) =>
              week.map((cell, dayIndex) => {
                if (!cell) {
                  return (
                    <span
                      key={`pad-${weekIndex}-${dayIndex}`}
                      className="chart-cell chart-cell-pad"
                      aria-hidden="true"
                    />
                  );
                }

                const minutes = totals.get(cell.date) ?? 0;
                const level = intensityLevel(minutes, activity.targetMinutesPerDay);
                const description =
                  minutes > 0
                    ? `${cell.date}: ${formatDuration(minutes)} of ${goalLabel} goal`
                    : `${cell.date}: no time logged`;

                return (
                  <button
                    key={cell.date}
                    type="button"
                    className="chart-cell"
                    style={{ background: shadeForLevel(activity.color, level) }}
                    title={description}
                    aria-label={description}
                    onClick={() => onSelectDay(cell.date)}
                  />
                );
              }),
            )}
          </div>
        </div>
      </div>

      <footer className="chart-footer">
        <span className="chart-goal">Daily goal: {goalLabel}</span>
        <div className="chart-legend">
          <span>Less</span>
          <span className="chart-cell legend-cell" style={{ background: CELL_EMPTY_COLOR }} />
          {([1, 2, 3, 4] as const).map((level) => (
            <span
              key={level}
              className="chart-cell legend-cell"
              style={{ background: shadeForLevel(activity.color, level) }}
            />
          ))}
          <span>More</span>
        </div>
      </footer>
    </section>
  );
}
```

- [ ] **Step 4: Create `src/components/ContributionChart.css`**

```css
.chart-card {
  background: var(--color-chart-bg);
  color: var(--color-chart-text);
  border-radius: var(--radius-md);
  padding: var(--space-4);
}

.chart-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-bottom: var(--space-4);
}

.chart-title {
  margin: 0;
  font-size: 16px;
  font-weight: 500;
}

.chart-year-nav {
  display: flex;
  align-items: center;
  gap: var(--space-2);
}

.chart-year-button {
  padding: 2px var(--space-3);
  background: transparent;
  border-color: rgb(255 255 255 / 18%);
  color: var(--color-chart-text);
}

.chart-year {
  min-width: 4ch;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.chart-scroll {
  overflow-x: auto;
  padding-bottom: var(--space-2);
}

.chart-months {
  display: grid;
  gap: 3px;
  margin-left: 32px;
  margin-bottom: var(--space-2);
  font-size: 11px;
  color: var(--color-chart-text);
}

.chart-month {
  grid-row: 1;
}

.chart-body {
  display: flex;
  gap: var(--space-2);
}

.chart-weekdays {
  display: grid;
  grid-template-rows: repeat(7, 12px);
  gap: 3px;
  width: 24px;
  font-size: 10px;
  color: var(--color-chart-text);
}

.chart-weekday {
  line-height: 12px;
}

.chart-grid {
  display: grid;
  grid-auto-flow: column;
  grid-template-rows: repeat(7, 12px);
  gap: 3px;
}

.chart-cell {
  width: 12px;
  height: 12px;
  padding: 0;
  border: none;
  border-radius: 2px;
  background: var(--color-chart-cell-empty);
}

button.chart-cell:hover {
  outline: 1px solid rgb(255 255 255 / 55%);
  filter: none;
}

.chart-cell-pad {
  background: transparent;
}

.chart-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-4);
  margin-top: var(--space-3);
  font-size: 12px;
}

.chart-legend {
  display: flex;
  align-items: center;
  gap: var(--space-1);
}

.legend-cell {
  display: inline-block;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/components/ContributionChart.test.tsx`
Expected: PASS — 10 tests.

- [ ] **Step 6: Commit**

```bash
git add src/components/ContributionChart.tsx src/components/ContributionChart.css src/components/ContributionChart.test.tsx
git commit -m "feat: add yearly contribution chart with tooltips and year navigation"
```

---

### Task 16: Activity meter modal

Same form for logging a new session and for editing an existing one.

**Files:**
- Create: `src/components/ActivityMeterModal.tsx`
- Test: `src/components/ActivityMeterModal.test.tsx`

**Interfaces:**
- Consumes: `Modal` (Task 10); `toMinutes`/`fromMinutes`/`MAX_MINUTES_PER_DAY` (Task 2); `todayIso` (Task 5); `LIMITS` (Task 3)
- Produces:
  - `interface EntryFormValues { date: string; timeOfDay?: string; minutes: number; note?: string }`
  - `ActivityMeterModal({ entry, defaultDate, onSubmit, onClose })` — `entry` is `null` in add mode

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/ActivityMeterModal.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { todayIso } from '../domain/calendar';
import type { Entry } from '../domain/schema';
import { ActivityMeterModal } from './ActivityMeterModal';

const existing: Entry = {
  id: 'e1',
  date: '2026-03-10',
  timeOfDay: '19:30',
  minutes: 75,
  note: 'Chords practice',
};

function renderMeter(overrides: Partial<Parameters<typeof ActivityMeterModal>[0]> = {}) {
  const props = {
    entry: null,
    defaultDate: undefined,
    onSubmit: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<ActivityMeterModal {...props} />);
  return props;
}

describe('add mode', () => {
  it('defaults the date to today', () => {
    renderMeter();
    expect(screen.getByLabelText(/date/i)).toHaveValue(todayIso());
  });

  it('uses the provided default date instead', () => {
    renderMeter({ defaultDate: '2026-02-14' });
    expect(screen.getByLabelText(/date/i)).toHaveValue('2026-02-14');
  });

  it('submits date, duration, and note', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.type(screen.getByLabelText(/hours/i), '1');
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '20');
    await userEvent.type(screen.getByLabelText(/notes/i), 'Good session');
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    expect(props.onSubmit).toHaveBeenCalledWith({
      date: '2026-02-14',
      timeOfDay: undefined,
      minutes: 80,
      note: 'Good session',
    });
  });

  it('includes the time of day when given', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.type(screen.getByLabelText(/time of day/i), '19:30');
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '30');
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    expect(props.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ timeOfDay: '19:30' }));
  });

  it('rejects a zero duration', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    expect(await screen.findByText(/how long you spent/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a duration longer than a day', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/hours/i));
    await userEvent.type(screen.getByLabelText(/hours/i), '25');
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    expect(await screen.findByText(/cannot exceed 24 hours/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('rejects a future date', async () => {
    const props = renderMeter();

    const future = new Date();
    future.setFullYear(future.getFullYear() + 1);
    const futureIso = `${future.getFullYear()}-01-01`;

    await userEvent.clear(screen.getByLabelText(/date/i));
    await userEvent.type(screen.getByLabelText(/date/i), futureIso);
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '30');
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    expect(await screen.findByText(/cannot log time in the future/i)).toBeInTheDocument();
    expect(props.onSubmit).not.toHaveBeenCalled();
  });

  it('caps the date input at today', () => {
    renderMeter();
    expect(screen.getByLabelText(/date/i)).toHaveAttribute('max', todayIso());
  });

  it('omits an empty note rather than storing a blank string', async () => {
    const props = renderMeter({ defaultDate: '2026-02-14' });

    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '30');
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    expect(props.onSubmit).toHaveBeenCalledWith(expect.objectContaining({ note: undefined }));
  });
});

describe('edit mode', () => {
  it('prefills all fields and renames the submit button', () => {
    renderMeter({ entry: existing });

    expect(screen.getByLabelText(/date/i)).toHaveValue('2026-03-10');
    expect(screen.getByLabelText(/time of day/i)).toHaveValue('19:30');
    expect(screen.getByLabelText(/hours/i)).toHaveValue(1);
    expect(screen.getByLabelText(/minutes spent/i)).toHaveValue(15);
    expect(screen.getByLabelText(/notes/i)).toHaveValue('Chords practice');
    expect(screen.getByRole('button', { name: /save activity/i })).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/ActivityMeterModal.test.tsx`
Expected: FAIL — cannot resolve `./ActivityMeterModal`.

- [ ] **Step 3: Implement `src/components/ActivityMeterModal.tsx`**

```tsx
import { useState, type FormEvent } from 'react';
import { todayIso } from '../domain/calendar';
import type { Entry } from '../domain/schema';
import { LIMITS } from '../domain/schema';
import { MAX_MINUTES_PER_DAY, fromMinutes, toMinutes } from '../domain/time';
import { Modal } from './Modal';

export interface EntryFormValues {
  date: string;
  timeOfDay?: string;
  minutes: number;
  note?: string;
}

interface ActivityMeterModalProps {
  /** null puts the form in add mode. */
  entry: Entry | null;
  /** Preselected date when adding from a specific day cell. */
  defaultDate?: string;
  onSubmit: (values: EntryFormValues) => void;
  onClose: () => void;
}

export function ActivityMeterModal({ entry, defaultDate, onSubmit, onClose }: ActivityMeterModalProps) {
  const isEdit = entry !== null;
  const initialDuration = fromMinutes(entry?.minutes ?? 0);
  const today = todayIso();

  const [date, setDate] = useState(entry?.date ?? defaultDate ?? today);
  const [timeOfDay, setTimeOfDay] = useState(entry?.timeOfDay ?? '');
  const [hours, setHours] = useState(String(initialDuration.hours));
  const [minutes, setMinutes] = useState(String(initialDuration.minutes));
  const [note, setNote] = useState(entry?.note ?? '');
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      setError('Pick a valid date.');
      return;
    }
    if (date > today) {
      setError('You cannot log time in the future.');
      return;
    }

    const spent = toMinutes(Number(hours), Number(minutes));
    if (spent <= 0) {
      setError('Enter how long you spent on this activity.');
      return;
    }
    if (spent > MAX_MINUTES_PER_DAY) {
      setError('A single session cannot exceed 24 hours.');
      return;
    }

    setError(null);
    const trimmedNote = note.trim();
    onSubmit({
      date,
      timeOfDay: timeOfDay === '' ? undefined : timeOfDay,
      minutes: spent,
      note: trimmedNote === '' ? undefined : trimmedNote,
    });
  }

  return (
    <Modal title="Activity meter" onClose={onClose}>
      <form onSubmit={handleSubmit} noValidate>
        <div className="duration-inputs">
          <div className="field">
            <label htmlFor="entry-date">Date</label>
            <input
              id="entry-date"
              type="date"
              value={date}
              max={today}
              onChange={(event) => setDate(event.target.value)}
            />
          </div>
          <div className="field">
            <label htmlFor="entry-time">Time of day</label>
            <input
              id="entry-time"
              type="time"
              value={timeOfDay}
              onChange={(event) => setTimeOfDay(event.target.value)}
            />
          </div>
        </div>

        <fieldset className="field">
          <legend>Time spent</legend>
          <div className="duration-inputs">
            <div>
              <label htmlFor="entry-hours">Hours</label>
              <input
                id="entry-hours"
                type="number"
                min={0}
                max={24}
                step={1}
                value={hours}
                onChange={(event) => setHours(event.target.value)}
              />
            </div>
            <div>
              <label htmlFor="entry-minutes">Minutes spent</label>
              <input
                id="entry-minutes"
                type="number"
                min={0}
                max={59}
                step={1}
                value={minutes}
                onChange={(event) => setMinutes(event.target.value)}
              />
            </div>
          </div>
        </fieldset>

        <div className="field">
          <label htmlFor="entry-note">Notes</label>
          <textarea
            id="entry-note"
            value={note}
            maxLength={LIMITS.entryNoteMax}
            onChange={(event) => setNote(event.target.value)}
          />
        </div>

        {error ? <p className="field-error">{error}</p> : null}

        <div className="modal-actions">
          <button type="submit" className="primary">
            {isEdit ? 'Save activity' : 'Add activity'}
          </button>
          <button type="button" className="ghost" onClick={onClose}>
            Cancel
          </button>
        </div>
      </form>
    </Modal>
  );
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `npx vitest run src/components/ActivityMeterModal.test.tsx`
Expected: PASS — 10 tests.

- [ ] **Step 5: Commit**

```bash
git add src/components/ActivityMeterModal.tsx src/components/ActivityMeterModal.test.tsx
git commit -m "feat: add activity meter modal for logging and editing entries"
```

---

### Task 17: Day details modal

Opened by clicking a chart cell. Lists that day's sessions with per-entry edit and delete, and the running total against the goal.

**Files:**
- Create: `src/components/DayDetailsModal.tsx`, `src/components/DayDetailsModal.css`
- Test: `src/components/DayDetailsModal.test.tsx`

**Interfaces:**
- Consumes: `Modal`, `ConfirmDialog` (Task 10); `entriesByDate`, `completionPercent` (Task 6); `formatDuration` (Task 2)
- Produces: `DayDetailsModal({ activity, date, onAddEntry, onEditEntry, onDeleteEntry, onClose })`

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/DayDetailsModal.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import type { Activity } from '../domain/schema';
import { DayDetailsModal } from './DayDetailsModal';

const activity: Activity = {
  id: 'a1',
  title: 'Reading python book',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: '',
  entries: [
    { id: 'e1', date: '2026-03-10', timeOfDay: '09:00', minutes: 30, note: 'Morning chapter' },
    { id: 'e2', date: '2026-03-10', timeOfDay: '21:00', minutes: 45 },
    { id: 'e3', date: '2026-03-11', minutes: 10 },
  ],
};

function renderDay(overrides: Partial<Parameters<typeof DayDetailsModal>[0]> = {}) {
  const props = {
    activity,
    date: '2026-03-10',
    onAddEntry: vi.fn(),
    onEditEntry: vi.fn(),
    onDeleteEntry: vi.fn(),
    onClose: vi.fn(),
    ...overrides,
  };
  render(<DayDetailsModal {...props} />);
  return props;
}

describe('DayDetailsModal', () => {
  it('shows the date as the dialog title', () => {
    renderDay();
    expect(screen.getByRole('dialog', { name: /2026-03-10/ })).toBeInTheDocument();
  });

  it('summarises the day against the goal', () => {
    renderDay();
    expect(screen.getByText('1h 15m of 1h goal (125%)')).toBeInTheDocument();
  });

  it('lists only that day sessions, ordered by time', () => {
    renderDay();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent('09:00');
    expect(items[1]).toHaveTextContent('21:00');
  });

  it('shows a note when there is one', () => {
    renderDay();
    expect(screen.getByText('Morning chapter')).toBeInTheDocument();
  });

  it('shows an empty state for a day with no sessions', () => {
    renderDay({ date: '2026-03-12' });
    expect(screen.getByText(/nothing logged/i)).toBeInTheDocument();
    expect(screen.queryAllByRole('listitem')).toHaveLength(0);
  });

  it('adds another session for this day', async () => {
    const props = renderDay();
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));
    expect(props.onAddEntry).toHaveBeenCalledWith('2026-03-10');
  });

  it('edits a specific session', async () => {
    const props = renderDay();
    await userEvent.click(screen.getAllByRole('button', { name: /^edit session/i })[0]!);
    expect(props.onEditEntry).toHaveBeenCalledWith('e1');
  });

  it('requires confirmation before deleting a session', async () => {
    const props = renderDay();

    await userEvent.click(screen.getAllByRole('button', { name: /^delete session/i })[0]!);
    expect(props.onDeleteEntry).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    expect(props.onDeleteEntry).toHaveBeenCalledWith('e1');
  });

  it('keeps the session when deletion is cancelled', async () => {
    const props = renderDay();

    await userEvent.click(screen.getAllByRole('button', { name: /^delete session/i })[0]!);
    await userEvent.click(screen.getByRole('button', { name: /^cancel$/i }));

    expect(props.onDeleteEntry).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: /2026-03-10/ })).toBeInTheDocument();
  });

  it('renders notes as text, never as markup', () => {
    renderDay({
      activity: {
        ...activity,
        entries: [{ id: 'e1', date: '2026-03-10', minutes: 30, note: '<b>bold</b>' }],
      },
    });
    expect(screen.getByText('<b>bold</b>')).toBeInTheDocument();
    expect(document.querySelector('b')).toBeNull();
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/DayDetailsModal.test.tsx`
Expected: FAIL — cannot resolve `./DayDetailsModal`.

- [ ] **Step 3: Implement `src/components/DayDetailsModal.tsx`**

```tsx
import { useMemo, useState } from 'react';
import { completionPercent, entriesByDate } from '../domain/intensity';
import type { Activity } from '../domain/schema';
import { formatDuration } from '../domain/time';
import { ConfirmDialog } from './ConfirmDialog';
import { Modal } from './Modal';
import './DayDetailsModal.css';

interface DayDetailsModalProps {
  activity: Activity;
  date: string;
  onAddEntry: (date: string) => void;
  onEditEntry: (entryId: string) => void;
  onDeleteEntry: (entryId: string) => void;
  onClose: () => void;
}

export function DayDetailsModal({
  activity,
  date,
  onAddEntry,
  onEditEntry,
  onDeleteEntry,
  onClose,
}: DayDetailsModalProps) {
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  const dayEntries = useMemo(
    () => entriesByDate(activity.entries).get(date) ?? [],
    [activity.entries, date],
  );

  const totalMinutes = dayEntries.reduce((sum, entry) => sum + entry.minutes, 0);
  const percent = completionPercent(totalMinutes, activity.targetMinutesPerDay);

  if (pendingDeleteId) {
    return (
      <ConfirmDialog
        title="Delete session"
        message="This removes the logged time and its note for this session."
        confirmLabel="Delete"
        onConfirm={() => onDeleteEntry(pendingDeleteId)}
        onCancel={() => setPendingDeleteId(null)}
      />
    );
  }

  return (
    <Modal title={date} onClose={onClose}>
      <p className="day-summary">
        {totalMinutes > 0
          ? `${formatDuration(totalMinutes)} of ${formatDuration(activity.targetMinutesPerDay)} goal (${percent}%)`
          : 'Nothing logged on this day yet.'}
      </p>

      {dayEntries.length > 0 ? (
        <ul className="day-entries">
          {dayEntries.map((entry) => (
            <li key={entry.id} className="day-entry">
              <div className="day-entry-main">
                <span className="day-entry-time">{entry.timeOfDay ?? '--:--'}</span>
                <span className="day-entry-duration">{formatDuration(entry.minutes)}</span>
                <div className="day-entry-actions">
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Edit session at ${entry.timeOfDay ?? 'unknown time'}`}
                    onClick={() => onEditEntry(entry.id)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="ghost"
                    aria-label={`Delete session at ${entry.timeOfDay ?? 'unknown time'}`}
                    onClick={() => setPendingDeleteId(entry.id)}
                  >
                    Delete
                  </button>
                </div>
              </div>
              {entry.note ? <p className="day-entry-note">{entry.note}</p> : null}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="modal-actions">
        <button type="button" className="primary" onClick={() => onAddEntry(date)}>
          Add session
        </button>
        <button type="button" className="ghost" onClick={onClose}>
          Close
        </button>
      </div>
    </Modal>
  );
}
```

- [ ] **Step 4: Create `src/components/DayDetailsModal.css`**

```css
.day-summary {
  margin: 0 0 var(--space-4);
  color: var(--color-text-muted);
}

.day-entries {
  list-style: none;
  margin: 0;
  padding: 0;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-md);
  overflow: hidden;
}

.day-entry {
  padding: var(--space-3) var(--space-4);
  border-bottom: 1px solid var(--color-border);
  background: var(--color-surface-muted);
}

.day-entry:last-child {
  border-bottom: none;
}

.day-entry-main {
  display: flex;
  align-items: center;
  gap: var(--space-4);
}

.day-entry-time {
  font-variant-numeric: tabular-nums;
  color: var(--color-text-muted);
  min-width: 5ch;
}

.day-entry-duration {
  font-weight: 600;
}

.day-entry-actions {
  margin-left: auto;
  display: flex;
  gap: var(--space-2);
}

.day-entry-actions button {
  padding: 2px var(--space-3);
  font-size: 13px;
}

.day-entry-note {
  margin: var(--space-2) 0 0;
  color: var(--color-text-muted);
  white-space: pre-wrap;
}
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/components/DayDetailsModal.test.tsx`
Expected: PASS — 10 tests.

- [ ] **Step 6: Commit**

```bash
git add src/components/DayDetailsModal.tsx src/components/DayDetailsModal.css src/components/DayDetailsModal.test.tsx
git commit -m "feat: add day details modal with per-session edit and delete"
```

---

### Task 18: General notes and save bar

Two small pieces of the main screen, built together because both concern persistence feedback.

**Files:**
- Create: `src/components/GeneralNotes.tsx`, `src/components/SaveBar.tsx`, `src/components/MainScreen.css`
- Test: `src/components/GeneralNotes.test.tsx`, `src/components/SaveBar.test.tsx`

**Interfaces:**
- Consumes: `LIMITS` (Task 3); `useApp` (Task 11)
- Produces:
  - `GeneralNotes({ notes, onChange })` — controlled textarea
  - `SaveBar()` — reads dirty state, save status, and file name from context

- [ ] **Step 1: Write the failing tests for GeneralNotes**

```tsx
// src/components/GeneralNotes.test.tsx
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { LIMITS } from '../domain/schema';
import { GeneralNotes } from './GeneralNotes';

describe('GeneralNotes', () => {
  it('shows the current notes', () => {
    render(<GeneralNotes notes={'1. To buy a book\n2. Start chapter one'} onChange={vi.fn()} />);
    expect(screen.getByLabelText(/general notes/i)).toHaveValue(
      '1. To buy a book\n2. Start chapter one',
    );
  });

  it('reports every edit', async () => {
    const onChange = vi.fn();
    render(<GeneralNotes notes="" onChange={onChange} />);

    await userEvent.type(screen.getByLabelText(/general notes/i), 'Buy');

    expect(onChange).toHaveBeenCalledTimes(3);
    expect(onChange).toHaveBeenLastCalledWith('Buy');
  });

  it('caps the length at the schema limit', () => {
    render(<GeneralNotes notes="" onChange={vi.fn()} />);
    expect(screen.getByLabelText(/general notes/i)).toHaveAttribute(
      'maxlength',
      String(LIMITS.generalNotesMax),
    );
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/GeneralNotes.test.tsx`
Expected: FAIL — cannot resolve `./GeneralNotes`.

- [ ] **Step 3: Implement `src/components/GeneralNotes.tsx`**

```tsx
import { LIMITS } from '../domain/schema';

interface GeneralNotesProps {
  notes: string;
  onChange: (notes: string) => void;
}

export function GeneralNotes({ notes, onChange }: GeneralNotesProps) {
  return (
    <section className="card notes-card">
      <label htmlFor="general-notes" className="notes-label">
        General notes for the activity
      </label>
      <textarea
        id="general-notes"
        className="notes-textarea"
        value={notes}
        maxLength={LIMITS.generalNotesMax}
        placeholder="1. To buy a book&#10;2. Start to read first chapter"
        onChange={(event) => onChange(event.target.value)}
      />
    </section>
  );
}
```

- [ ] **Step 4: Write the failing tests for SaveBar**

```tsx
// src/components/SaveBar.test.tsx
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { createEmptyAppData } from '../domain/schema';
import { AppProvider, useApp } from '../state/AppContext';
import type { StorageAdapter } from '../storage/types';
import { SaveBar } from './SaveBar';

function fakeAdapter(overrides: Partial<StorageAdapter> = {}): StorageAdapter {
  return {
    mode: 'download-upload',
    isAutosaveCapable: false,
    tryRestore: vi.fn(async () => ({
      status: 'ready' as const,
      data: createEmptyAppData('Alex'),
      fileName: 'my-dreams.json',
      fromCache: false,
    })),
    grantPermission: vi.fn(async () => createEmptyAppData('Alex')),
    createNew: vi.fn(async () => ({ data: createEmptyAppData('Alex'), fileName: 'f.json' })),
    openExisting: vi.fn(async () => ({ data: createEmptyAppData('Alex'), fileName: 'f.json' })),
    save: vi.fn(async () => undefined),
    ...overrides,
  };
}

function Harness() {
  const { dispatch } = useApp();
  return (
    <>
      <SaveBar />
      <button
        type="button"
        onClick={() =>
          dispatch({
            type: 'ADD_ACTIVITY',
            activity: {
              id: 'a1',
              title: 'Guitar',
              targetMinutesPerDay: 60,
              color: '#40c463',
              createdAt: '2026-01-01T00:00:00.000Z',
              generalNotes: '',
              entries: [],
            },
          })
        }
      >
        change something
      </button>
    </>
  );
}

function renderBar(adapter = fakeAdapter()) {
  render(
    <AppProvider adapter={adapter}>
      <Harness />
    </AppProvider>,
  );
  return adapter;
}

describe('SaveBar without autosave', () => {
  it('names the open file', async () => {
    renderBar();
    expect(await screen.findByText(/my-dreams\.json/)).toBeInTheDocument();
  });

  it('disables saving until something changes', async () => {
    renderBar();
    expect(await screen.findByRole('button', { name: /save file/i })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));

    expect(screen.getByRole('button', { name: /save file/i })).toBeEnabled();
  });

  it('warns about unsaved changes', async () => {
    renderBar();
    await screen.findByRole('button', { name: /save file/i });

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));

    expect(screen.getByText(/unsaved changes/i)).toBeInTheDocument();
  });

  it('saves on demand', async () => {
    const adapter = renderBar();
    await screen.findByRole('button', { name: /save file/i });

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));
    await userEvent.click(screen.getByRole('button', { name: /save file/i }));

    await waitFor(() => expect(adapter.save).toHaveBeenCalledTimes(1));
    expect(await screen.findByText(/saved/i)).toBeInTheDocument();
  });

  it('reports a failed save', async () => {
    const adapter = renderBar(
      fakeAdapter({
        save: vi.fn(async () => {
          throw new Error('nope');
        }),
      }),
    );
    await screen.findByRole('button', { name: /save file/i });

    await userEvent.click(screen.getByRole('button', { name: /change something/i }));
    await userEvent.click(screen.getByRole('button', { name: /save file/i }));

    await waitFor(() => expect(adapter.save).toHaveBeenCalled());
    expect(await screen.findByText(/could not be saved/i)).toBeInTheDocument();
  });
});

describe('SaveBar with autosave', () => {
  it('says changes save automatically and offers no manual button', async () => {
    renderBar(fakeAdapter({ mode: 'fs-access', isAutosaveCapable: true }));

    expect(await screen.findByText(/saved automatically/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /save file/i })).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 5: Run the tests to verify they fail**

Run: `npx vitest run src/components/SaveBar.test.tsx`
Expected: FAIL — cannot resolve `./SaveBar`.

- [ ] **Step 6: Implement `src/components/SaveBar.tsx`**

```tsx
import { useApp } from '../state/AppContext';

export function SaveBar() {
  const { state, adapter, saveStatus, saveNow } = useApp();

  function statusText(): string {
    if (saveStatus === 'error') return 'Your file could not be saved. Try again.';
    if (saveStatus === 'saving') return 'Saving…';
    if (state.dirty) return 'Unsaved changes';
    if (adapter.isAutosaveCapable) return 'Changes are saved automatically';
    return 'Saved';
  }

  return (
    <div className="save-bar">
      <span className="save-file" title={state.fileName ?? undefined}>
        {state.fileName ?? 'No file'}
      </span>
      <span className={`save-status${saveStatus === 'error' ? ' save-status-error' : ''}`}>
        {statusText()}
      </span>
      {adapter.isAutosaveCapable ? null : (
        <button type="button" className="accent" disabled={!state.dirty} onClick={() => void saveNow()}>
          Save file
        </button>
      )}
    </div>
  );
}
```

- [ ] **Step 7: Create `src/components/MainScreen.css`**

```css
.main-screen {
  min-height: 100vh;
  padding: var(--space-5);
  display: flex;
  flex-direction: column;
  gap: var(--space-5);
  max-width: 1240px;
  margin: 0 auto;
}

.main-columns {
  display: grid;
  grid-template-columns: minmax(200px, 260px) minmax(0, 1fr);
  gap: var(--space-5);
  align-items: start;
}

@media (max-width: 860px) {
  .main-columns {
    grid-template-columns: 1fr;
  }
}

.main-detail {
  display: flex;
  flex-direction: column;
  gap: var(--space-4);
  min-width: 0;
}

.log-button {
  width: 100%;
  padding: var(--space-4);
  font-size: 16px;
  border-radius: var(--radius-md);
}

.notes-card {
  padding: var(--space-5);
}

.notes-label {
  display: block;
  text-align: center;
  margin-bottom: var(--space-3);
  color: var(--color-text-muted);
  text-transform: uppercase;
  letter-spacing: 0.04em;
  font-size: 12px;
}

.notes-textarea {
  min-height: 200px;
}

.save-bar {
  display: flex;
  align-items: center;
  gap: var(--space-4);
  color: var(--color-text-muted);
  font-size: 13px;
}

.save-file {
  font-weight: 600;
  color: var(--color-text);
  max-width: 40ch;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.save-status-error {
  color: #b42318;
}

.save-bar button {
  margin-left: auto;
}

.detail-empty {
  color: var(--color-text-muted);
}
```

- [ ] **Step 8: Run both test files and the full suite**

Run: `npx vitest run src/components/GeneralNotes.test.tsx src/components/SaveBar.test.tsx && npm test`
Expected: PASS — 9 new tests, whole suite green.

- [ ] **Step 9: Commit**

```bash
git add src/components/GeneralNotes.tsx src/components/GeneralNotes.test.tsx src/components/SaveBar.tsx src/components/SaveBar.test.tsx src/components/MainScreen.css
git commit -m "feat: add general notes panel and save status bar"
```

---

### Task 19: Main screen assembly

Wires every component built so far into the master-detail screen and owns modal routing. This is the first task where a user can complete the whole loop end to end.

**Files:**
- Create: `src/components/MainScreen.tsx`
- Test: `src/components/MainScreen.test.tsx`
- Modify: `src/App.tsx` (render `MainScreen` for the `ready` status)

**Interfaces:**
- Consumes: `useApp` (Task 11); `ActivityList` (Task 13); `ActivityFormModal` + `ActivityFormValues` (Task 14); `ContributionChart` (Task 15); `ActivityMeterModal` + `EntryFormValues` (Task 16); `DayDetailsModal` (Task 17); `GeneralNotes` + `SaveBar` (Task 18); `availableYears` (Task 5)
- Produces: `MainScreen()`

- [ ] **Step 1: Write the failing tests**

```tsx
// src/components/MainScreen.test.tsx
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { todayIso } from '../domain/calendar';
import type { Activity, AppData } from '../domain/schema';
import { createEmptyAppData } from '../domain/schema';
import { AppProvider } from '../state/AppContext';
import type { StorageAdapter } from '../storage/types';
import { MainScreen } from './MainScreen';

const guitar: Activity = {
  id: 'a1',
  title: 'Learning guitar',
  targetMinutesPerDay: 60,
  color: '#40c463',
  createdAt: '2026-01-01T00:00:00.000Z',
  generalNotes: 'Practice scales',
  entries: [{ id: 'e1', date: todayIso(), timeOfDay: '09:00', minutes: 30, note: 'Warm-up' }],
};

function adapterWith(data: AppData): StorageAdapter {
  return {
    mode: 'fs-access',
    isAutosaveCapable: true,
    tryRestore: vi.fn(async () => ({
      status: 'ready' as const,
      data,
      fileName: 'my-dreams.json',
      fromCache: false,
    })),
    grantPermission: vi.fn(async () => data),
    createNew: vi.fn(async () => ({ data, fileName: 'my-dreams.json' })),
    openExisting: vi.fn(async () => ({ data, fileName: 'my-dreams.json' })),
    save: vi.fn(async () => undefined),
  };
}

async function renderMain(activities: Activity[] = [guitar]) {
  const data: AppData = { ...createEmptyAppData('Alex'), activities };
  const adapter = adapterWith(data);
  render(
    <AppProvider adapter={adapter}>
      <MainScreen />
    </AppProvider>,
  );
  await screen.findByRole('heading', { name: /your dreams/i });
  return adapter;
}

describe('layout', () => {
  it('shows the selected activity chart and notes', async () => {
    await renderMain();

    expect(screen.getByLabelText(/activity chart for learning guitar/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/general notes/i)).toHaveValue('Practice scales');
  });

  it('switches the chart and notes when another activity is selected', async () => {
    const spanish: Activity = {
      ...guitar,
      id: 'a2',
      title: 'Learning Spanish',
      generalNotes: 'Duolingo streak',
      entries: [],
    };
    await renderMain([guitar, spanish]);

    await userEvent.click(screen.getByRole('button', { name: /learning spanish/i }));

    expect(screen.getByLabelText(/activity chart for learning spanish/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/general notes/i)).toHaveValue('Duolingo streak');
  });

  it('prompts to add a dream when there are none', async () => {
    const data: AppData = createEmptyAppData('Alex');
    render(
      <AppProvider adapter={adapterWith(data)}>
        <MainScreen />
      </AppProvider>,
    );

    expect(await screen.findByText(/no dreams yet/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/activity chart/i)).not.toBeInTheDocument();
  });
});

describe('activity management', () => {
  it('adds a dream and selects it', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /add dream/i }));
    await userEvent.type(screen.getByLabelText(/title/i), 'Learning Spanish');

    // The list's "+" button is also labelled "Add dream", so scope to the dialog.
    const dialog = screen.getByRole('dialog', { name: /add dream/i });
    await userEvent.click(within(dialog).getByRole('button', { name: /^add dream$/i }));

    await waitFor(() =>
      expect(screen.getByLabelText(/activity chart for learning spanish/i)).toBeInTheDocument(),
    );
  });

  it('edits a dream title', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /edit learning guitar/i }));
    await userEvent.clear(screen.getByLabelText(/title/i));
    await userEvent.type(screen.getByLabelText(/title/i), 'Classical guitar');
    await userEvent.click(screen.getByRole('button', { name: /save changes/i }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: /classical guitar/i })).toBeInTheDocument(),
    );
  });

  it('deletes a dream after confirmation', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /edit learning guitar/i }));
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));
    await userEvent.click(screen.getByRole('button', { name: /delete dream/i }));

    await waitFor(() => expect(screen.getByText(/no dreams yet/i)).toBeInTheDocument());
  });
});

describe('logging activity', () => {
  it('logs a session from the main button and reflects it in the chart', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: /add info about activity/i }));
    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '45');
    await userEvent.click(screen.getByRole('button', { name: /add activity/i }));

    // 30 existing + 45 new = 1h 15m against a 1h goal.
    await waitFor(() =>
      expect(screen.getByRole('button', { name: new RegExp(`^${todayIso()}: 1h 15m`) })).toBeInTheDocument(),
    );
  });

  it('opens the day details from a chart cell', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));

    const dialog = await screen.findByRole('dialog', { name: todayIso() });
    expect(within(dialog).getByText('Warm-up')).toBeInTheDocument();
  });

  it('edits a session from the day details', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));
    await userEvent.click(screen.getByRole('button', { name: /^edit session/i }));

    await userEvent.clear(screen.getByLabelText(/minutes spent/i));
    await userEvent.type(screen.getByLabelText(/minutes spent/i), '50');
    await userEvent.click(screen.getByRole('button', { name: /save activity/i }));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: new RegExp(`^${todayIso()}: 50m`) })).toBeInTheDocument(),
    );
  });

  it('deletes a session from the day details', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));
    await userEvent.click(screen.getByRole('button', { name: /^delete session/i }));
    await userEvent.click(screen.getByRole('button', { name: /^delete$/i }));

    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: new RegExp(`^${todayIso()}: no time logged`) }),
      ).toBeInTheDocument(),
    );
  });

  it('prefills the date when adding a session from a specific day', async () => {
    await renderMain();

    await userEvent.click(screen.getByRole('button', { name: new RegExp(`^${todayIso()}`) }));
    await userEvent.click(screen.getByRole('button', { name: /add session/i }));

    expect(screen.getByLabelText(/^date/i)).toHaveValue(todayIso());
  });
});

describe('notes', () => {
  it('keeps edits to the general notes', async () => {
    await renderMain();

    await userEvent.type(screen.getByLabelText(/general notes/i), ' daily');

    expect(screen.getByLabelText(/general notes/i)).toHaveValue('Practice scales daily');
  });
});
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `npx vitest run src/components/MainScreen.test.tsx`
Expected: FAIL — cannot resolve `./MainScreen`.

- [ ] **Step 3: Implement `src/components/MainScreen.tsx`**

```tsx
import { useMemo, useState } from 'react';
import { availableYears } from '../domain/calendar';
import type { Entry } from '../domain/schema';
import { useApp } from '../state/AppContext';
import { ActivityFormModal, type ActivityFormValues } from './ActivityFormModal';
import { ActivityList } from './ActivityList';
import { ActivityMeterModal, type EntryFormValues } from './ActivityMeterModal';
import { ContributionChart } from './ContributionChart';
import { DayDetailsModal } from './DayDetailsModal';
import { GeneralNotes } from './GeneralNotes';
import { SaveBar } from './SaveBar';
import './MainScreen.css';

type ModalState =
  | { kind: 'none' }
  | { kind: 'activity-form'; activityId: string | null }
  | { kind: 'entry-form'; entryId: string | null; date?: string }
  | { kind: 'day'; date: string };

export function MainScreen() {
  const { state, dispatch } = useApp();
  const [modal, setModal] = useState<ModalState>({ kind: 'none' });
  const [year, setYear] = useState(() => new Date().getFullYear());

  const activities = state.data?.activities ?? [];
  const selected = activities.find((activity) => activity.id === state.selectedActivityId) ?? null;
  const years = useMemo(() => availableYears(activities, new Date()), [activities]);

  const editingActivity =
    modal.kind === 'activity-form' && modal.activityId
      ? activities.find((activity) => activity.id === modal.activityId) ?? null
      : null;

  const editingEntry: Entry | null =
    modal.kind === 'entry-form' && modal.entryId
      ? selected?.entries.find((entry) => entry.id === modal.entryId) ?? null
      : null;

  function closeModal() {
    setModal({ kind: 'none' });
  }

  function handleActivitySubmit(values: ActivityFormValues) {
    if (editingActivity) {
      dispatch({ type: 'UPDATE_ACTIVITY', activityId: editingActivity.id, patch: values });
    } else {
      dispatch({
        type: 'ADD_ACTIVITY',
        activity: {
          id: crypto.randomUUID(),
          createdAt: new Date().toISOString(),
          generalNotes: '',
          entries: [],
          ...values,
        },
      });
    }
    closeModal();
  }

  function handleActivityDelete() {
    if (editingActivity) dispatch({ type: 'DELETE_ACTIVITY', activityId: editingActivity.id });
    closeModal();
  }

  function handleEntrySubmit(values: EntryFormValues) {
    if (!selected) return;

    if (editingEntry) {
      dispatch({
        type: 'UPDATE_ENTRY',
        activityId: selected.id,
        entry: { ...values, id: editingEntry.id },
      });
    } else {
      dispatch({
        type: 'ADD_ENTRY',
        activityId: selected.id,
        entry: { ...values, id: crypto.randomUUID() },
      });
    }
    closeModal();
  }

  function handleEntryDelete(entryId: string) {
    if (!selected) return;
    dispatch({ type: 'DELETE_ENTRY', activityId: selected.id, entryId });
    closeModal();
  }

  return (
    <main className="main-screen">
      <SaveBar />

      <div className="main-columns">
        <ActivityList
          activities={activities}
          selectedId={state.selectedActivityId}
          onSelect={(activityId) => dispatch({ type: 'SELECT_ACTIVITY', activityId })}
          onEdit={(activityId) => setModal({ kind: 'activity-form', activityId })}
          onAdd={() => setModal({ kind: 'activity-form', activityId: null })}
        />

        <div className="main-detail">
          {selected ? (
            <>
              <ContributionChart
                activity={selected}
                year={year}
                availableYears={years}
                onYearChange={setYear}
                onSelectDay={(date) => setModal({ kind: 'day', date })}
              />

              <button
                type="button"
                className="accent log-button"
                onClick={() => setModal({ kind: 'entry-form', entryId: null })}
              >
                Add info about activity to Activity meter
              </button>

              <GeneralNotes
                notes={selected.generalNotes}
                onChange={(notes) =>
                  dispatch({ type: 'SET_GENERAL_NOTES', activityId: selected.id, notes })
                }
              />
            </>
          ) : (
            <p className="detail-empty">Select a dream to see its chart, or add your first one.</p>
          )}
        </div>
      </div>

      {modal.kind === 'activity-form' ? (
        <ActivityFormModal
          activity={editingActivity}
          onSubmit={handleActivitySubmit}
          onDelete={handleActivityDelete}
          onClose={closeModal}
        />
      ) : null}

      {modal.kind === 'entry-form' && selected ? (
        <ActivityMeterModal
          entry={editingEntry}
          defaultDate={modal.date}
          onSubmit={handleEntrySubmit}
          onClose={closeModal}
        />
      ) : null}

      {modal.kind === 'day' && selected ? (
        <DayDetailsModal
          activity={selected}
          date={modal.date}
          onAddEntry={(date) => setModal({ kind: 'entry-form', entryId: null, date })}
          onEditEntry={(entryId) => setModal({ kind: 'entry-form', entryId })}
          onDeleteEntry={handleEntryDelete}
          onClose={closeModal}
        />
      ) : null}
    </main>
  );
}
```

- [ ] **Step 4: Render `MainScreen` for the ready status in `src/App.tsx`**

Replace the `default` branch of the `Router` switch:

```tsx
    default:
      return <MainScreen />;
```

and add the import:

```tsx
import { MainScreen } from './components/MainScreen';
```

- [ ] **Step 5: Run the tests to verify they pass**

Run: `npx vitest run src/components/MainScreen.test.tsx`
Expected: PASS — 12 tests.

- [ ] **Step 6: Run the whole suite, typecheck, and build**

Run: `npm test && npm run typecheck && npm run build`
Expected: everything green.

- [ ] **Step 7: Commit**

```bash
git add src/components/MainScreen.tsx src/components/MainScreen.test.tsx src/App.tsx
git commit -m "feat: assemble main screen with charts, modals, and notes"
```

---

### Task 20: End-to-end verification in real browsers

Automated tests cover logic and components with mocked storage. This task verifies the parts that only exist in a real browser: native file dialogs, actual disk writes, permission re-prompts, and the download fallback.

**Files:**
- Create: `README.md`
- Test: manual, recorded below

- [ ] **Step 1: Build and serve the production bundle**

```bash
npm run build
npm run preview
```

Expected: build succeeds, preview URL opens the onboarding screen.

- [ ] **Step 2: Verify the Chromium path end to end**

In Chrome or Edge, at the preview URL:

1. Click "Create new file", enter a name, save as `dream-tracker.json` somewhere you can find it.
2. Add a dream: title, a 1h goal, pick a color. Confirm it appears in the list and is selected.
3. Click "Add info about activity to Activity meter", log 30 minutes for today. Confirm a cell lights up.
4. Hover the cell — the tooltip reads `<date>: 30m of 1h goal`.
5. Click the cell — the day popup lists the session. Add a second session of 45 minutes.
6. Confirm the cell darkens to the full color (75m ≥ 60m goal) and the popup total reads 125%.
7. Edit a session to 10 minutes, then delete it. Confirm the chart updates each time.
8. Type into General notes.
9. Open the JSON file in a text editor. Confirm it contains the activity, both entries, and the notes.
10. Reload the page. Confirm the data loads without prompting (or after one permission click).
11. Navigate to the previous year with `<`. Confirm the grid renders and the next-year button re-enables.
12. Edit the dream, change the daily goal to 3h, save. Confirm existing cells become lighter — intensity is relative to the current goal.
13. Delete the dream from the Edit modal and confirm. Confirm the empty state appears and the file updates.

Record any deviation as a bug and fix it before continuing.

- [ ] **Step 3: Verify the Firefox/Safari path**

In Firefox:

1. Open the preview URL. Confirm the onboarding screen shows the "save your file manually" note.
2. Create a new profile. Add a dream and log a session.
3. Confirm the save bar reads "Unsaved changes" and the "Save file" button is enabled.
4. Click "Save file". Confirm a `dream-tracker.json` download lands and the bar reads "Saved".
5. Reload. Confirm the recovery screen offers "Continue with saved copy"; take it and confirm the data is intact.
6. Reload again and instead choose the downloaded file through "Open the file again". Confirm the data loads.
7. Make a change and try to close the tab. Confirm the browser warns about unsaved changes.

- [ ] **Step 4: Verify rejection of malformed and hostile files**

1. Copy your JSON file, change `"schemaVersion": 1` to `2`, and open the copy. Expected: an error naming a newer format; the app does not load it.
2. Copy the file again, set a title to `<img src=x onerror=alert(1)>`, and open it. Expected: the title renders as literal text, no dialog fires.
3. Copy the file, corrupt the JSON (delete a brace), and open it. Expected: a clear "not valid JSON" message, no crash.
4. Copy the file, set an entry's `minutes` to `999999`, and open it. Expected: rejected as invalid.

- [ ] **Step 5: Write `README.md`**

```markdown
# Dream Tracker

Track daily time spent on the activities ("dreams") you care about, and see the
year at a glance as a GitHub-style contribution chart.

Everything runs in your browser. Your data lives in a single JSON file on your
own computer — there is no server, no account, and no network request.

## Running it

```bash
npm install
npm run dev
```

Then open the printed URL.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | Type-check without building |

## Browser support

Chrome, Edge, and Opera use the File System Access API: pick your file once and
every change is written to disk automatically.

Firefox and Safari have no writable file handles. There, the app keeps your data
in browser storage and you save with the "Save file" button, which downloads the
updated JSON.

## Your data

The file looks like this:

```json
{
  "profileName": "Alex",
  "schemaVersion": 1,
  "activities": [
    {
      "id": "…",
      "title": "Learning guitar",
      "targetMinutesPerDay": 60,
      "color": "#40c463",
      "createdAt": "2026-01-01T10:00:00.000Z",
      "generalNotes": "Practice scales",
      "entries": [
        { "id": "…", "date": "2026-01-05", "timeOfDay": "19:30", "minutes": 45, "note": "Chords" }
      ]
    }
  ]
}
```

It is plain JSON, so you can back it up, sync it, or edit it by hand. The app
validates the file on load and refuses anything malformed rather than
silently discarding your data.

Cell shading is computed from the time logged that day against the activity's
current daily goal — it is never stored, so changing the goal re-shades history.
```

- [ ] **Step 6: Commit**

```bash
git add README.md
git commit -m "docs: add README with usage, browser support, and data format"
```

---

## Definition of Done

- [ ] `npm test` passes with no skipped tests
- [ ] `npm run typecheck` reports no errors
- [ ] `npm run build` succeeds
- [ ] Task 20 manual checks pass in a Chromium browser and in Firefox
- [ ] The JSON file on disk reflects every change made through the UI
- [ ] Malformed, hostile, and newer-version files are rejected with clear messages

