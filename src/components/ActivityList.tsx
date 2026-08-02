import type { Activity } from '../domain/schema';
import './ActivityList.css';

interface ActivityListProps {
  activities: Activity[];
  selectedId: string | null;
  onSelect: (activityId: string) => void;
  onEdit: (activityId: string) => void;
  onAdd: () => void;
}

export function ActivityList({
  activities,
  selectedId,
  onSelect,
  onEdit,
  onAdd,
}: ActivityListProps) {
  return (
    <section className="activity-list" aria-label="Your activities">
      <header className="activity-list-header">
        <h1 className="activity-list-title">Your activities</h1>
        {/* Quiet on purpose: once activities exist, adding another is a secondary
            act, and the signal LED belongs to the record control. */}
        <button type="button" className="activity-add" onClick={onAdd} aria-label="Add activity">
          +
        </button>
      </header>

      {activities.length === 0 ? null : (
        <ul className="activity-items">
          {activities.map((activity) => {
            const isSelected = activity.id === selectedId;
            return (
              <li key={activity.id} className="activity-item">
                <button
                  type="button"
                  className={`activity-button${isSelected ? ' selected' : ''}`}
                  aria-current={isSelected ? 'true' : undefined}
                  onClick={() => onSelect(activity.id)}
                >
                  <span
                    className="activity-swatch"
                    style={{ background: activity.color }}
                    aria-hidden="true"
                  />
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
