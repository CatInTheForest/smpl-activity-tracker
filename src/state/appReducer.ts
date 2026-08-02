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
      return {
        ...state,
        status: 'needs-permission',
        fileName: action.fileName,
        errorMessage: null,
      };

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
      // With a file already open, a failure (say, picking a broken file to
      // switch to) must not throw away the working screen. Report it in place.
      return state.status === 'ready'
        ? { ...state, errorMessage: action.message }
        : { ...state, status: 'error', errorMessage: action.message };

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
      const activities = state.data.activities.filter(
        (activity) => activity.id !== action.activityId,
      );
      const selectionSurvives = activities.some(
        (activity) => activity.id === state.selectedActivityId,
      );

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
