import { Search, Flame, Clock } from 'lucide-react';
import type { SortMode } from '../lib/recipes';

interface FilterBarProps {
  search: string;
  onSearchChange: (val: string) => void;
  selectedTag: string | null;
  onSelectTag: (tag: string | null) => void;
  availableTags: string[];
  sort: SortMode;
  onSortChange: (sort: SortMode) => void;
}

export function FilterBar({
  search,
  onSearchChange,
  selectedTag,
  onSelectTag,
  availableTags,
  sort,
  onSortChange,
}: FilterBarProps) {
  return (
    <div className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search recipes by title or author..."
            className="w-full rounded-lg border border-neutral-800 bg-neutral-900 py-2 pl-9 pr-3 text-sm text-neutral-100 placeholder-neutral-500 outline-none transition focus:border-amber-500/60"
          />
        </div>

        <div className="inline-flex rounded-lg border border-neutral-800 bg-neutral-900 p-1">
          <button
            type="button"
            onClick={() => onSortChange('newest')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              sort === 'newest'
                ? 'bg-neutral-800 text-amber-300'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Clock className="h-3.5 w-3.5" />
            Newest
          </button>
          <button
            type="button"
            onClick={() => onSortChange('most_liked')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1 text-xs font-medium transition ${
              sort === 'most_liked'
                ? 'bg-neutral-800 text-amber-300'
                : 'text-neutral-400 hover:text-neutral-200'
            }`}
          >
            <Flame className="h-3.5 w-3.5" />
            Most Liked
          </button>
        </div>
      </div>

      {availableTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => onSelectTag(null)}
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
              selectedTag === null
                ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
            }`}
          >
            All
          </button>
          {availableTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => onSelectTag(selectedTag === tag ? null : tag)}
              className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
                selectedTag === tag
                  ? 'bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40'
                  : 'bg-neutral-900 text-neutral-400 hover:bg-neutral-800 hover:text-neutral-200'
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
