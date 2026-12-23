import { useEffect, useState, useSyncExternalStore } from 'react';
import { Flag, Pause, Play, RotateCcw } from 'lucide-react';
import { haptic } from '../../utils/haptics';
import { formatStopwatch, idleStopwatch, lapStopwatch, pauseStopwatch, startStopwatch, stopwatchElapsed, stopwatchStore } from '../../utils/stopwatch';

/** Stopwatch with laps. Shared by everyone, kept in memory only. */
export function Stopwatch() {
  const state = useSyncExternalStore(stopwatchStore.subscribe, stopwatchStore.get);
  const running = state.startedAt !== null;
  const [, setTick] = useState(0);
  useEffect(() => {
    if (!running) return undefined;
    let frame = 0;
    const loop = () => {
      setTick((tick) => tick + 1);
      frame = window.requestAnimationFrame(loop);
    };
    frame = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(frame);
  }, [running]);

  const now = Date.now();
  const elapsed = stopwatchElapsed(state, now);
  const laps = state.laps.map((split, index) => ({ number: index + 1, split, lap: split - (index > 0 ? state.laps[index - 1] : 0) }));
  const lapTimes = laps.map((lap) => lap.lap);
  const fastest = laps.length > 1 ? Math.min(...lapTimes) : null;
  const slowest = laps.length > 1 ? Math.max(...lapTimes) : null;
  const currentLap = elapsed - (state.laps.length ? state.laps[state.laps.length - 1] : 0);
  // The second hand: one turn a minute.
  const angle = ((elapsed % 60000) / 60000) * 360;

  return (
    <div className={`stopwatch${running ? ' is-running' : ''}`} data-testid="stopwatch">
      <div className="stopwatch__dial" aria-hidden="true">
        <span className="stopwatch__hand" style={{ transform: `rotate(${angle}deg)` }} />
        {Array.from({ length: 60 }, (_, index) => (
          <span key={index} className={`stopwatch__tick${index % 5 === 0 ? ' is-major' : ''}`} style={{ transform: `rotate(${index * 6}deg)` }} />
        ))}
      </div>
      <p className="stopwatch__time" role="timer" aria-live="off" data-testid="stopwatch-time">
        {formatStopwatch(elapsed)}
      </p>
      {laps.length > 0 && <p className="stopwatch__lap-now">Lap {laps.length + 1}: {formatStopwatch(currentLap)}</p>}

      <div className="stopwatch__actions">
        {running ? (
          <button type="button" className="button button--ghost" onClick={() => stopwatchStore.set(lapStopwatch(state, Date.now()))} data-testid="stopwatch-lap">
            <Flag size={16} aria-hidden="true" /> Lap
          </button>
        ) : (
          <button type="button" className="button button--ghost" onClick={() => stopwatchStore.set(idleStopwatch())} disabled={elapsed === 0} data-testid="stopwatch-reset">
            <RotateCcw size={16} aria-hidden="true" /> Reset
          </button>
        )}
        <button
          type="button"
          className="button button--primary"
          onClick={() => {
            haptic('tap');
            stopwatchStore.set(running ? pauseStopwatch(state, Date.now()) : startStopwatch(state, Date.now()));
          }}
          data-testid="stopwatch-toggle"
        >
          {running ? <Pause size={16} aria-hidden="true" /> : <Play size={16} aria-hidden="true" />} {running ? 'Pause' : elapsed > 0 ? 'Resume' : 'Start'}
        </button>
      </div>

      {laps.length > 0 && (
        <ol className="stopwatch__laps" reversed aria-label="Laps">
          {[...laps].reverse().map((lap) => (
            <li key={lap.number} className={lap.lap === fastest ? 'is-fastest' : lap.lap === slowest ? 'is-slowest' : undefined}>
              <span>Lap {lap.number}</span>
              <span>{formatStopwatch(lap.lap)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
