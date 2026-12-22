import React from 'react';
import { Search } from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import type { NavigationRoute } from '../../types/media';

const ROUTE_TITLES: Record<NavigationRoute, string> = {
  home: 'Home',
  music: 'Music',
  videos: 'Videos',
  playlists: 'Playlists',
  queue: 'Play Queue',
  settings: 'Settings',
};

const ROUTE_SEARCH_PLACEHOLDERS: Record<NavigationRoute, string> = {
  home: 'Search songs, albums, artists, videos, playlists...',
  music: 'Search songs, albums, or artists...',
  videos: 'Search videos or folders...',
  playlists: 'Search playlists or media...',
  queue: 'Search library...',
  settings: 'Search library...',
};

export function TopBar() {
  const { route, setSearchOpen } = useAidem();

  return (
    <div className="relative z-10 shrink-0 min-w-0 px-3.5 @min-[680px]/shell:px-5 @min-[960px]/shell:px-6 pt-2.5 @min-[680px]/shell:pt-3 pb-1">
      <header className="glass-panel flex items-center justify-between gap-3 @min-[680px]/shell:gap-5 @min-[960px]/shell:gap-6 h-[52px] @min-[680px]/shell:h-14 px-3.5 @min-[680px]/shell:px-4 @min-[960px]/shell:px-5 rounded-xl @min-[680px]/shell:rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.09] shadow-[0_4px_18px_rgba(15,23,42,0.045)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.22)] min-w-0">
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <h1 className="text-[16px] @min-[680px]/shell:text-[17px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            {ROUTE_TITLES[route]}
          </h1>
        </div>

        {/* Single Global Search Bar (context-aware placeholder) */}
        <button
          type="button"
          onClick={() => setSearchOpen(true)}
          aria-label="Open global search"
          className="flex items-center justify-between gap-3 h-9 min-w-0 flex-1 max-w-md px-3 rounded-lg border border-slate-900/[0.08] dark:border-white/[0.09] bg-white/55 dark:bg-white/[0.04] hover:bg-white/80 dark:hover:bg-white/[0.07] text-slate-500 dark:text-slate-400 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
        >
          <span className="flex items-center gap-2 text-sm min-w-0 flex-1">
            <Search className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate hidden @min-[540px]/shell:inline">
              {ROUTE_SEARCH_PLACEHOLDERS[route]}
            </span>
            <span className="truncate @min-[540px]/shell:hidden">Search library...</span>
          </span>
          <kbd className="hidden @min-[640px]/shell:inline-block font-mono text-[11px] text-slate-500 dark:text-slate-400 px-1.5 py-0.5 rounded border border-slate-900/10 dark:border-white/10 shrink-0">
            Ctrl K
          </kbd>
        </button>
      </header>
    </div>
  );
}
