import { useMemo, useState } from 'react';
import { availableYears } from '../domain/calendar';
import type { Entry } from '../domain/schema';
import { useApp } from '../state/AppContext';
import { ActivityFormModal, type ActivityFormValues } from './ActivityFormModal';
import { ActivityList } from './ActivityList';
import { ActivityMeterModal, type EntryFormValues } from './ActivityMeterModal';
import { ContributionChart } from './ContributionChart';
import { DayDetailsModal } from './DayDetailsModal';
import { EmptyState } from './EmptyState';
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

  // With nothing tracked yet, the two-column layout is mostly empty space and
  // two competing "nothing here" messages. One centered invitation instead.
  if (activities.length === 0) {
    return (
      <main className="main-screen">
        <SaveBar />
        <EmptyState onAdd={() => setModal({ kind: 'activity-form', activityId: null })} />

        {modal.kind === 'activity-form' ? (
          <ActivityFormModal
            activity={null}
            onSubmit={handleActivitySubmit}
            onDelete={handleActivityDelete}
            onClose={closeModal}
          />
        ) : null}
      </main>
    );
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
                className="primary rec log-button"
                onClick={() => setModal({ kind: 'entry-form', entryId: null })}
              >
                Log time
              </button>

              <GeneralNotes
                notes={selected.generalNotes}
                onChange={(notes) =>
                  dispatch({ type: 'SET_GENERAL_NOTES', activityId: selected.id, notes })
                }
              />
            </>
          ) : (
            <p className="detail-empty">Select an activity to see its chart, or add your first one.</p>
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
