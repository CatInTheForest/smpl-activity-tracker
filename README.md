# Activity Tracker

Track daily time spent on the activities you care about, and see the
year at a glance as a GitHub-style contribution chart.

Everything runs in your browser. Your data lives in a single JSON file on your
own computer — there is no server, no account, and no network request.

## Requirements

Node.js 22.13 or newer (Vite 8 and jsdom 30 both require it). Check with
`node --version`.

## Running it

```bash
npm install
npm run dev
```

Then open the printed URL. On first visit you will be asked to create a new
data file or open an existing one.

## Commands

| Command | What it does |
| --- | --- |
| `npm start` | Build and open the finished app |
| `npm run dev` | Start the dev server, with hot reload |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve an existing production build |
| `npm test` | Run the unit suite once |
| `npm run test:watch` | Run unit tests in watch mode |
| `npm run test:e2e` | Run the functional suite in a real browser |
| `npm run test:e2e:ui` | Same, with Playwright's interactive runner |
| `npm run test:all` | Both suites |
| `npm run typecheck` | Type-check without building |

First run of the functional suite needs the browser binary once:
`npx playwright install chromium`.

## Hosting it

`npm run build` produces a `dist/` folder of plain static files. Nothing on the
server side is needed to run them — but they do have to be *served*, over
`http://` or `https://`. Opening `dist/index.html` straight from disk does not
work: browsers refuse to load ES modules from a `file://` origin, and the file
picker is unavailable there too.

So either serve `dist/` locally when you want it, or put it somewhere permanent.

### GitHub Pages

The app is a good fit: it is entirely static, and it never sends your data
anywhere, so hosting the *code* publicly does not expose anything you track.
Your JSON file stays on your own machine either way.

`.github/workflows/deploy.yml` builds and publishes on every push to `main`,
after the type check and both test suites pass. To switch it on:

1. Create a repository on GitHub and push this branch to `main`.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. Push. The workflow publishes to `https://<user>.github.io/<repo>/`.

The build reads `BASE_PATH` so assets resolve under the repository subpath; the
workflow sets it from the repository name, and local builds stay at the root.

Free GitHub Pages requires a public repository. Nothing in this repository
contains tracked data, so that only publishes the source.

## Notes

Both the activity notes and a session's note take a small amount of formatting:

| Type this | Get |
| --- | --- |
| `**bold**` | **bold** |
| `*italic*` | *italic* |
| `__underline__` | underline |

Activity notes read as formatted text and switch to an editor with **Edit
notes**; a session's note is edited in place, since that modal is already a
form. Either way the toolbar's B / I / U wrap the selected words, and clicking
again unwraps them.

The file stores the markers verbatim, so notes stay readable and editable in a
plain text editor. Markup is parsed into React elements, never into HTML, so a
note cannot inject anything.

Underline has no Markdown equivalent, so `__x__` means underline here rather
than the bold it would mean in strict Markdown.

## Appearance

Two chassis, switched from the status strip: **Panel**, a cream hardware face,
and **Studio**, the same instrument in a dark rack. The choice is a per-browser
preference kept in `localStorage`, so it never travels with your data or marks
the file as unsaved.

## Browser support

Chrome, Edge, and Opera use the File System Access API: pick your file once and
every change is written to disk automatically about a second later.

Firefox and Safari have no writable file handles. There, the app keeps your data
in browser storage and you save with the "Save file" button, which downloads the
updated JSON. The app warns you before closing a tab with unsaved changes.

## How the chart works

Each cell is one day. Its shade comes from the time you logged that day divided
by that activity's current daily goal:

| Completion | Shade |
| --- | --- |
| nothing logged | empty |
| under 34% | faintest |
| 34–66% | fainter |
| 67–99% | fainter still |
| 100% or more | full activity color |

Going past the goal does not darken the cell further. The shade is computed on
the fly and never stored, so raising or lowering a goal re-shades your whole
history against the new target.

Several sessions on the same day are summed. Hover a cell for the total, click
it to see each session, edit it, or delete it.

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

It is plain JSON, so you can back it up, sync it, or edit it by hand. Time is
always stored in minutes; the hours/minutes inputs are a UI convenience.

The app validates the file on load and refuses anything malformed rather than
silently dropping your data. Files written by a newer version of the app are
rejected instead of being downgraded.

## Project layout

```
src/
  domain/      Pure logic: time math, schema validation, palette, calendar,
               intensity, note formatting
  storage/     Two file-access adapters behind one interface, plus feature detection
  state/       Reducer, the context that wires it to storage, and the theme
  components/  Screens and modals
e2e/           Functional tests, run in a real browser
docs/          design.md, and the implementation plan it was built from
.scratch/      Ignored. Anything a local run or a debugging session leaves behind
```

Domain and storage modules have no React dependency and are unit-tested
directly. Tests live next to the code they cover as `*.test.ts(x)`.

## Testing

Two suites, each covering what the other cannot.

**Unit and component tests** (`src/**/*.test.ts(x)`, Vitest + Testing Library)
cover pure logic and single components against a mocked storage adapter. They
are fast and they render inside `StrictMode`, which is where dev-only
double-effect bugs surface.

**Functional tests** (`e2e/`, Playwright) drive the production build in a real
browser: real file writes, real reloads, real CSP, real layout.

The one thing no automated test can drive is the operating system's file
dialog. So `e2e/fixtures.ts` replaces only that: `showSaveFilePicker` and
`showOpenFilePicker` return handles backed by the Origin Private File System.
Those are genuine `FileSystemFileHandle` objects, so everything behind the
dialog — permission checks, reading, validating, writing, remembering the
handle in IndexedDB across a reload — is the real application code path.

| Spec | Covers |
| --- | --- |
| `onboarding.spec.ts` | Both entry paths, name validation, and the Firefox-style file input |
| `tracking.spec.ts` | Activity CRUD, logging and editing sessions, chart rendering and alignment, year navigation, notes, and exactly what lands in the file |
| `persistence.spec.ts` | Reload restore, a lost handle, a file deleted behind the app, autosave, and the manual-download path |
| `file-validation.spec.ts` | Newer schema versions, malformed JSON, out-of-range values, prototype pollution, XSS payloads, and the network lockdown |
| `picker-failures.spec.ts` | What the user sees when the file dialog is dismissed, blocked, or throws |
| `themes-and-files.spec.ts` | Switching chassis, remembering the choice, and opening a different file mid-session |

The `downloadPage` fixture deletes the pickers entirely, which is how the
Firefox and Safari code path stays under test from a Chromium runner.
