import type { ReactNode } from 'react';
import { Check, Circle, X as XIcon } from 'lucide-react';
import type { AttendanceMap, AttendanceStatus, DateKey } from '../../types/gym';
import { getDayState, isMarkableState, type TrackerContext } from '../../utils/consistencyUtils';
import { attendanceHeading } from '../../utils/todayStatus';
import { AnimatedCheck } from '../ui/AnimatedCheck';
import { SaveMark } from '../ui/SaveButton';
import { useAttendanceButtons } from '../../hooks/useAttendanceButtons';

interface CompactAttendanceProps {
  attendance: AttendanceMap;
  context: TrackerContext;
  /** Resolves true once saved, and reports errors itself. */
  onChoose: (date: DateKey, status: AttendanceStatus | null) => Promise<boolean>;
  /** Shows the third "Clear Mark" option (Today page). */
  allowClear?: boolean;
}

/**
 * Small today-only attendance control. Uses the shared attendance service through `onChoose`.
 * The heading follows today's mark immediately: green when went, red when missed.
 * Went / Did Not Go, plus Clear Mark when `allowClear` (the Today page).
 */
export function CompactAttendance({ attendance, context, onChoose, allowClear = false }: CompactAttendanceProps) {
  const { todayKey } = context;
  const { press, stateOf } = useAttendanceButtons((choice) => onChoose(todayKey, choice));
  const state = getDayState(todayKey, attendance, context);
  const status = attendance.get(todayKey);

  if (!isMarkableState(state)) {
    return (
      <p className="compact-attendance compact-attendance--rest" role="status">
        {state === 'sunday' ? 'Sunday is a rest day.' : 'Attendance can’t be logged today.'}
      </p>
    );
  }

  const choose = (next: AttendanceStatus, source: HTMLElement) => press(next, { party: next === status ? null : source });
  const mark = (choice: AttendanceStatus | 'CLEAR', icon: ReactNode) => (stateOf(choice) === 'idle' ? icon : <SaveMark state={stateOf(choice)} />);
  const heading = attendanceHeading(status);

  return (
    <section className="compact-attendance" aria-label="Today's attendance" data-testid="compact-attendance">
      <p
        className={`compact-attendance__title today-heading today-heading--${heading.tone}`} data-testid="attendance-heading" aria-live="polite">
        {heading.text}
      </p>
      <div className="compact-attendance__actions">
        <button
          type="button"
          className={`icon-toggle icon-toggle--attended${status === 'ATTENDED' ? ' is-active' : ''}`}
          aria-label="Went to Gym"
          aria-pressed={status === 'ATTENDED'}
          title="Went to Gym"
          onClick={(event) => choose('ATTENDED', event.currentTarget)}
        >
          {mark('ATTENDED', status === 'ATTENDED' ? <AnimatedCheck /> : <Check size={16} aria-hidden="true" />)}
        </button>
        <button
          type="button"
          className={`icon-toggle icon-toggle--missed${status === 'MISSED' ? ' is-active' : ''}`}
          aria-label="Did Not Go"
          aria-pressed={status === 'MISSED'}
          title="Did Not Go"
          onClick={(event) => choose('MISSED', event.currentTarget)}
        >
          {mark('MISSED', <XIcon size={16} aria-hidden="true" />)}
        </button>
        {allowClear && (
          <button
            type="button"
            className="icon-toggle icon-toggle--clear"
            aria-label="Clear Mark"
            title="Clear Mark"
            disabled={!status && stateOf('CLEAR') === 'idle'}
            onClick={() => press('CLEAR')}
          >
            {mark('CLEAR', <Circle size={16} aria-hidden="true" />)}
          </button>
        )}
      </div>
    </section>
  );
}
