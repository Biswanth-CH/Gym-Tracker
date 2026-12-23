import { useState, type ReactNode } from 'react';
import { Check, Moon, X as XIcon } from 'lucide-react';
import type { AttendanceMap, AttendanceStatus, DateKey } from '../../types/gym';
import { getDayState, isMarkableState, type TrackerContext } from '../../utils/consistencyUtils';
import { formatDayNoYear } from '../../utils/dateUtils';
import { AttendanceModal } from './AttendanceModal';
import { AnimatedCheck } from '../ui/AnimatedCheck';
import { SaveMark } from '../ui/SaveButton';
import { useAttendanceButtons } from '../../hooks/useAttendanceButtons';
import type { SaveState } from '../../hooks/useSave';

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
  const { press, stateOf } = useAttendanceButtons((choice) => onChoose(todayKey, choice));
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
    if (status === choice) setIsEditing(true);
    else press(choice, { party: source });
  };

  return (
    <section className="today-log" aria-label="Today's attendance" data-testid="quick-attendance">
      <div className="today-log__text">
        <span className="today-log__label">{title}</span>
        <span className="today-log__date">{formatDayNoYear(todayKey)}</span>
      </div>
      <div className="today-log__actions">
        <AttendanceChip tone="attended" active={status === 'ATTENDED'} state={stateOf('ATTENDED')} label="Went to Gym" onPress={(source) => handleClick('ATTENDED', source)}>
          {status === 'ATTENDED' ? <AnimatedCheck /> : <Check size={16} aria-hidden="true" />}
          Went to Gym
        </AttendanceChip>
        <AttendanceChip tone="missed" active={status === 'MISSED'} state={stateOf('MISSED')} label="Did Not Go" onPress={(source) => handleClick('MISSED', source)}>
          <XIcon size={16} aria-hidden="true" />
          Did Not Go
        </AttendanceChip>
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

/** Shrinks to a circle while saving. The space it had stays, so nothing around it moves. */
function AttendanceChip({ tone, active, state, label, onPress, children }: { tone: 'attended' | 'missed'; active: boolean; state: SaveState; label: string; onPress: (source: HTMLElement) => void; children: ReactNode }) {
  /** Its full width, measured when pressed: a width can only move between two numbers. */
  const [width, setWidth] = useState<number>();
  return (
    <span className="chip-slot" style={{ minWidth: width }}>
      <button
        type="button"
        className={`chip-button chip-button--${tone}${active ? ' is-active' : ''}`}
        data-state={state}
        style={{ width: state === 'idle' ? width : 44 }}
        onClick={(event) => {
          const full = width ?? Math.ceil(event.currentTarget.getBoundingClientRect().width);
          event.currentTarget.style.width = `${full}px`;
          void event.currentTarget.offsetWidth; // so it starts from there
          setWidth(full);
          onPress(event.currentTarget);
        }}
        aria-label={state === 'idle' ? undefined : `${label}, ${state === 'saving' ? 'saving' : 'saved'}`}
        aria-busy={state === 'saving'}
        aria-pressed={active}
      >
        <span className="save-button__label">{children}</span>
        <SaveMark state={state} />
      </button>
    </span>
  );
}
