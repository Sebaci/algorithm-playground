import { useMemo, useState } from 'react';
import type { AnyAlgorithm } from '../types';

export function Sidebar({ algorithms, activeId }: { algorithms: AnyAlgorithm[]; activeId: string | null }) {
  const [query, setQuery] = useState('');
  const [activeTags, setActiveTags] = useState<string[]>([]);

  const allTags = useMemo(
    () => [...new Set(algorithms.flatMap((a) => a.tags))].sort(),
    [algorithms],
  );

  const visible = algorithms.filter((a) => {
    const q = query.trim().toLowerCase();
    const matchesQuery =
      q === '' ||
      a.name.toLowerCase().includes(q) ||
      a.summary.toLowerCase().includes(q) ||
      a.tags.some((t) => t.includes(q));
    const matchesTags = activeTags.every((t) => a.tags.includes(t));
    return matchesQuery && matchesTags;
  });

  const toggleTag = (tag: string) =>
    setActiveTags((tags) => (tags.includes(tag) ? tags.filter((t) => t !== tag) : [...tags, tag]));

  return (
    <aside className="sidebar">
      <input
        className="sidebar-search"
        type="search"
        placeholder="Search algorithms…"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search algorithms"
      />
      <div className="sidebar-tags">
        {allTags.map((tag) => (
          <button
            key={tag}
            className={`tag ${activeTags.includes(tag) ? 'active' : ''}`}
            onClick={() => toggleTag(tag)}
          >
            {tag}
          </button>
        ))}
      </div>
      <nav className="sidebar-list">
        {visible.map((a) => (
          <a key={a.id} href={`#/${a.id}`} className={`sidebar-item ${a.id === activeId ? 'active' : ''}`}>
            <span className="sidebar-item-name">{a.name}</span>
            <span className="sidebar-item-tags">{a.tags.join(' · ')}</span>
          </a>
        ))}
        {visible.length === 0 && <p className="sidebar-empty">No algorithm matches.</p>}
      </nav>
    </aside>
  );
}
