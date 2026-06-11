import { useEffect, useMemo, useState } from 'react';
import { algorithms } from './algorithms/registry';
import { Sidebar } from './components/Sidebar';
import { ThemeToggle } from './components/ThemeToggle';
import { Player, usePlayer } from './components/Player';
import type { AnyAlgorithm } from './types';

function useHashRoute(): string {
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => {
    const onChange = () => setHash(window.location.hash);
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return hash.replace(/^#\/?/, '');
}

export default function App() {
  const route = useHashRoute();
  const algorithm = algorithms.find((a) => a.id === route) ?? null;

  return (
    <div className="app">
      <header className="app-header">
        <a className="app-title" href="#/">
          <span className="app-logo">▷</span> Algorithm Playground
        </a>
        <ThemeToggle />
      </header>
      <Sidebar algorithms={algorithms} activeId={algorithm?.id ?? null} />
      <main className="app-main">
        {algorithm ? <AlgorithmPage key={algorithm.id} algorithm={algorithm} /> : <Welcome />}
      </main>
    </div>
  );
}

function Welcome() {
  return (
    <div className="welcome panel">
      <h1>Algorithm Playground</h1>
      <p>
        Interactive, step-by-step visualizations of classic algorithms — built for the moment a
        student asks <em>"but why does that work?"</em>.
      </p>
      <p>
        Pick an algorithm on the left. Then press <kbd>Space</kbd> to run or pause,{' '}
        <kbd>←</kbd>/<kbd>→</kbd> to step through, and <kbd>Home</kbd>/<kbd>End</kbd> to jump.
        Every step comes with an explanation of why it happens, and each page ends with a closer
        look at why the algorithm is correct.
      </p>
      <ul className="welcome-list">
        {algorithms.map((a) => (
          <li key={a.id}>
            <a href={`#/${a.id}`}>{a.name}</a> — {a.summary}
          </li>
        ))}
      </ul>
    </div>
  );
}

function AlgorithmPage({ algorithm }: { algorithm: AnyAlgorithm }) {
  const [generation, setGeneration] = useState(0);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const steps = useMemo(() => algorithm.createSteps(), [algorithm, generation]);
  const controls = usePlayer(steps);
  const step = steps[controls.index] ?? steps[0];
  if (!step) return null;

  const { View, Notes } = algorithm;

  return (
    <article className="algorithm-page">
      <header className="algorithm-header">
        <div>
          <h1>{algorithm.name}</h1>
          <p className="summary">{algorithm.summary}</p>
        </div>
        <div className="algorithm-meta">
          <div className="meta-tags">
            {algorithm.tags.map((t) => (
              <span key={t} className="tag static">{t}</span>
            ))}
          </div>
          <div className="meta-complexity" title={algorithm.complexity.notes}>
            <span>time {algorithm.complexity.time}</span>
            <span>space {algorithm.complexity.space}</span>
          </div>
        </div>
      </header>

      <View step={step} index={controls.index} steps={steps} />

      <div className="panel step-panel" aria-live="polite">
        <p className="step-title">
          <span className="step-number">Step {controls.index + 1}</span> {step.title}
        </p>
        <p className="step-description">{step.description}</p>
      </div>

      <div className="player-row">
        <Player controls={controls} length={steps.length} />
        {algorithm.supportsRegenerate && (
          <button className="regenerate" onClick={() => setGeneration((g) => g + 1)}>
            🎲 New example
          </button>
        )}
      </div>

      {Notes && <Notes step={step} index={controls.index} steps={steps} />}
    </article>
  );
}
