import { useEffect, useState } from 'react';
import { RestTimerControls } from '../components/restTimer/RestTimerPanel';
import { useRestTimer } from '../components/restTimer/RestTimerProvider';
import { Stopwatch } from '../components/stopwatch/Stopwatch';
import { DragSegmented } from '../components/ui/DragSegmented';

type Mode = 'rest' | 'stopwatch';

const MODES = [
  { id: 'rest', label: 'Rest timer', testId: 'timer-mode-rest' },
  { id: 'stopwatch', label: 'Stopwatch', testId: 'timer-mode-stopwatch' },
] as const;

/**
 * The shared Timer tab: a rest timer and a stopwatch anyone can use without opening a profile.
 * Nothing is saved to any profile; both keep running if you switch tabs.
 */
export function SharedTimerPage() {
  const { state, setShownOnPage } = useRestTimer();
  const [mode, setMode] = useState<Mode>('rest');
  useEffect(() => {
    setShownOnPage(mode === 'rest');
    return () => setShownOnPage(false);
  }, [mode, setShownOnPage]);

  return (
    <div className="page shared-timer-page" data-testid="shared-timer">
      <header className="dashboard-header">
        <h1 className="page-title">Timer</h1>
      </header>
      <DragSegmented
        className="shared-timer-page__modes"
        kind="tabs"
        label="Timer type"
        options={MODES}
        value={mode}
        onChange={setMode}
      />
      <section className="detail-card shared-timer-page__card" key={mode}>
        {mode === 'rest' ? <RestTimerControls live={state.status === 'running'} /> : <Stopwatch />}
      </section>
    </div>
  );
}
