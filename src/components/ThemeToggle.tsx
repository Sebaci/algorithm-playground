import { useEffect, useState } from 'react';

type ThemePref = 'light' | 'system' | 'dark';

const OPTIONS: { value: ThemePref; icon: string; label: string }[] = [
  { value: 'light', icon: '☀️', label: 'Light theme' },
  { value: 'system', icon: '💻', label: 'Follow system theme' },
  { value: 'dark', icon: '🌙', label: 'Dark theme' },
];

export function ThemeToggle() {
  const [pref, setPref] = useState<ThemePref>(() => {
    const saved = localStorage.getItem('theme');
    return saved === 'light' || saved === 'dark' ? saved : 'system';
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      document.documentElement.dataset.theme =
        pref === 'system' ? (mq.matches ? 'dark' : 'light') : pref;
    };
    apply();
    localStorage.setItem('theme', pref);
    if (pref === 'system') {
      mq.addEventListener('change', apply);
      return () => mq.removeEventListener('change', apply);
    }
  }, [pref]);

  return (
    <div className="theme-toggle" role="group" aria-label="Color theme">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          className={pref === opt.value ? 'active' : ''}
          onClick={() => setPref(opt.value)}
          title={opt.label}
          aria-label={opt.label}
          aria-pressed={pref === opt.value}
        >
          {opt.icon}
        </button>
      ))}
    </div>
  );
}
