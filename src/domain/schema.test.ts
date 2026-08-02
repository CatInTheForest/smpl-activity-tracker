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
    delete (file.activities[0]!.entries[0] as Record<string, unknown>).timeOfDay;
    delete (file.activities[0]!.entries[0] as Record<string, unknown>).note;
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
    file.activities[0]!.title = 'x'.repeat(LIMITS.titleMax + 1);
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects an empty title', () => {
    const file = validFile();
    file.activities[0]!.title = '';
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects a malformed color', () => {
    const file = validFile();
    file.activities[0]!.color = 'red; background: url(evil)';
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects a malformed date', () => {
    const file = validFile();
    file.activities[0]!.entries[0]!.date = '05/01/2026';
    expect(parseAppData(file).ok).toBe(false);
  });

  it('rejects non-positive, fractional, or over-a-day minutes', () => {
    for (const minutes of [0, -30, 12.5, 1441]) {
      const file = validFile();
      file.activities[0]!.entries[0]!.minutes = minutes;
      expect(parseAppData(file).ok, `minutes=${minutes}`).toBe(false);
    }
  });

  it('rejects a non-positive target', () => {
    const file = validFile();
    file.activities[0]!.targetMinutesPerDay = 0;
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
