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
    fileName: 'activity-tracker.json',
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

  it('SET_ERROR keeps a loaded file on screen instead of navigating away', () => {
    const next = appReducer(readyState(), { type: 'SET_ERROR', message: 'that file is broken' });

    expect(next.status).toBe('ready');
    expect(next.data?.activities).toHaveLength(1);
    expect(next.errorMessage).toBe('that file is broken');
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
    appReducer(state, {
      type: 'ADD_ENTRY',
      activityId: 'a1',
      entry: { id: 'e9', date: '2026-02-01', minutes: 10 },
    });
    expect(JSON.parse(JSON.stringify(state))).toEqual(snapshot);
  });
});
