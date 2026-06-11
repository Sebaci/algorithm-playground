import { useEffect, useRef, useState } from 'react';

export interface PlayerControls {
  index: number;
  playing: boolean;
  speed: number;
  seek: (i: number) => void;
  togglePlay: () => void;
  setSpeed: (s: number) => void;
}

const BASE_STEP_MS = 1300;

/**
 * Playback state for a precomputed trace, with global keyboard shortcuts:
 * space = run/pause, ←/→ = single step, Home/End = jump to start/end.
 * Resets whenever a different `steps` array instance is supplied.
 */
export function usePlayer(steps: readonly unknown[]): PlayerControls {
  const length = steps.length;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);

  const indexRef = useRef(index);
  indexRef.current = index;

  useEffect(() => {
    setIndex(0);
    setPlaying(false);
  }, [steps]);

  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => {
      setIndex((i) => {
        if (i >= length - 1) {
          setPlaying(false);
          return i;
        }
        return i + 1;
      });
    }, BASE_STEP_MS / speed);
    return () => clearInterval(id);
  }, [playing, speed, length]);

  const seek = (i: number) => setIndex(Math.max(0, Math.min(length - 1, i)));
  const togglePlay = () =>
    setPlaying((p) => {
      // Pressing play at the very end restarts from the beginning.
      if (!p && indexRef.current >= length - 1) setIndex(0);
      return !p;
    });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'SELECT' || t.tagName === 'TEXTAREA' || t.isContentEditable))
        return;
      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setPlaying(false);
        setIndex((i) => Math.min(length - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setPlaying(false);
        setIndex((i) => Math.max(0, i - 1));
      } else if (e.key === 'Home') {
        e.preventDefault();
        setPlaying(false);
        setIndex(0);
      } else if (e.key === 'End') {
        e.preventDefault();
        setPlaying(false);
        setIndex(length - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [length]);

  return { index, playing, speed, seek, togglePlay, setSpeed };
}

export function Player({ controls, length }: { controls: PlayerControls; length: number }) {
  const { index, playing, speed, seek, togglePlay, setSpeed } = controls;
  return (
    <div className="player">
      <div className="player-buttons">
        <button onClick={() => seek(0)} title="Jump to start (Home)" aria-label="Jump to start">
          ⏮
        </button>
        <button onClick={() => seek(index - 1)} title="Step back (←)" aria-label="Step back">
          ◀
        </button>
        <button
          className="play"
          onClick={togglePlay}
          title="Run / pause (Space)"
          aria-label={playing ? 'Pause' : 'Run'}
        >
          {playing ? '⏸' : '▶'}
        </button>
        <button onClick={() => seek(index + 1)} title="Step forward (→)" aria-label="Step forward">
          ▶︎
        </button>
        <button onClick={() => seek(length - 1)} title="Jump to end (End)" aria-label="Jump to end">
          ⏭
        </button>
      </div>
      <input
        className="player-slider"
        type="range"
        min={0}
        max={length - 1}
        value={index}
        onChange={(e) => seek(Number(e.target.value))}
        aria-label="Timeline"
      />
      <span className="player-counter">
        {index + 1} / {length}
      </span>
      <select
        className="player-speed"
        value={speed}
        onChange={(e) => setSpeed(Number(e.target.value))}
        aria-label="Playback speed"
      >
        {[0.5, 1, 2, 4].map((s) => (
          <option key={s} value={s}>
            {s}×
          </option>
        ))}
      </select>
    </div>
  );
}
