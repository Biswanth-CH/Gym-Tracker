import { useEffect, useState } from 'react';
import { RestTimerControls } from '../components/restTimer/RestTimerPanel';
import { useRestTimer } from '../components/restTimer/RestTimerProvider';
import { Stopwatch } from '../components/stopwatch/Stopwatch';

type Mode = 'rest' | 'stopwatch';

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
        <p className="shared-timer-page__note">For anyone. Nothing is saved, and both keep running if you switch tabs.</p>
      </header>
      <div className="segmented shared-timer-page__modes" role="tablist" aria-label="Timer type">
        {(['rest', 'stopwatch'] as const).map((value) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={mode === value}
            className={`segmented__option${mode === value ? ' is-active' : ''}`}
            onClick={() => setMode(value)}
            data-testid={`timer-mode-${value}`}
          >
            {value === 'rest' ? 'Rest timer' : 'Stopwatch'}
          </button>
        ))}
      </div>
      <section className="detail-card shared-timer-page__card" key={mode}>
        {mode === 'rest' ? <RestTimerControls live={state.status === 'running'} /> : <Stopwatch />}
      </section>
    </div>
  );
}
