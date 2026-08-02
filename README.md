# Dream Tracker

Track daily time spent on the activities ("dreams") you care about, and see the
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
| `npm run dev` | Start the dev server |
| `npm run build` | Type-check and build for production |
| `npm run preview` | Serve the production build |
| `npm test` | Run the test suite once |
| `npm run test:watch` | Run tests in watch mode |
| `npm run typecheck` | Type-check without building |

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
  domain/      Pure logic: time math, schema validation, palette, calendar, intensity
  storage/     Two file-access adapters behind one interface, plus feature detection
  state/       Reducer and the context that wires it to storage
  components/  Screens and modals
```

Domain and storage modules have no React dependency and are unit-tested
directly. Tests live next to the code they cover as `*.test.ts(x)`.
