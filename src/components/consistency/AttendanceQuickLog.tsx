import { useState } from 'react';
import { Check, Moon, X as XIcon } from 'lucide-react';
import type { AttendanceMap, AttendanceStatus, DateKey } from '../../types/gym';
import { getDayState, isMarkableState, type TrackerContext } from '../../utils/consistencyUtils';
import { formatDayNoYear } from '../../utils/dateUtils';
import { AttendanceModal } from './AttendanceModal';
import { AnimatedCheck } from '../ui/AnimatedCheck';
import { useAttendanceButtons } from '../../hooks/useAttendanceButtons';

interface AttendanceQuickLogProps {
  attendance: AttendanceMap;
  context: TrackerContext;
  /** `null` clears today's mark. Resolves true once saved, and reports errors itself. */
  onChoose: (date: DateKey, status: AttendanceStatus | null) => Promise<boolean>;
  title?: string;
}

/**
 * "Did you go to the gym today?" — one tap marks today.
 * Tapping the already-selected answer opens the full dialog to change or clear it.
 * Uses the existing attendance storage via the caller's useAttendance hook.
 */
export function AttendanceQuickLog({ attendance, context, onChoose, title = 'Did you go to the gym today?' }: AttendanceQuickLogProps) {
  const [isEditing, setIsEditing] = useState(false);
  const { todayKey } = context;
  const { press, isSaving } = useAttendanceButtons((choice) => onChoose(todayKey, choice));
  const state = getDayState(todayKey, attendance, context);
  const status = attendance.get(todayKey);

  if (!isMarkableState(state)) {
    return (
      <section className="today-log" aria-label="Today's attendance">
        <div className="today-log__text today-log__text--rest">
          <Moon size={20} aria-hidden="true" />
          <span>{state === 'sunday' ? 'Sunday is a rest day. Nothing to log today.' : 'Attendance can’t be logged for today.'}</span>
        </div>
      </section>
    );
  }

  const handleClick = (choice: AttendanceStatus, source: HTMLElement) => {
    if (isSaving()) return; // the second half of a double tap must not open the dialog
    if (status === choice) setIsEditing(true);
    else press(choice, source);
  };

  return (
    <section className="today-log" aria-label="Today's attendance" data-testid="quick-attendance">
      <div className="today-log__text">
        <span className="today-log__label">{title}</span>
        <span className="today-log__date">{formatDayNoYear(todayKey)}</span>
      </div>
      <div className="today-log__actions">
        <button
          type="button"
          className={`chip-button chip-button--attended${status === 'ATTENDED' ? ' is-active' : ''}`}
          onClick={(event) => handleClick('ATTENDED', event.currentTarget)}
          aria-pressed={status === 'ATTENDED'}
        >
          {status === 'ATTENDED' ? <AnimatedCheck /> : <Check size={16} aria-hidden="true" />}
          Went to Gym
        </button>
        <button
          type="button"
          className={`chip-button chip-button--missed${status === 'MISSED' ? ' is-active' : ''}`}
          onClick={(event) => handleClick('MISSED', event.currentTarget)}
          aria-pressed={status === 'MISSED'}
        >
          <XIcon size={16} aria-hidden="true" />
          Did Not Go
        </button>
      </div>
      <AttendanceModal
        dateKey={isEditing ? todayKey : null}
        status={status}
        isToday
        onClose={() => setIsEditing(false)}
        onChoose={(choice) => onChoose(todayKey, choice)}
      />
    </section>
  );
}
