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

export type ParseResult = { ok: true; data: AppData } | { ok: false; error: string };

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
        `This file was created by a newer version of Activity Tracker ` +
        `(format v${version}, this app supports v${CURRENT_SCHEMA_VERSION}). ` +
        `Update the app to open it.`,
    };
  }

  const result = appDataSchema.safeParse(raw);
  if (!result.success) {
    const first = result.error.issues[0];
    const path = first?.path.join('.') ?? '';
    const detail = first ? `${path ? `${path}: ` : ''}${first.message}` : 'unknown issue';
    return { ok: false, error: `This file is not a valid Activity Tracker file (${detail}).` };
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
