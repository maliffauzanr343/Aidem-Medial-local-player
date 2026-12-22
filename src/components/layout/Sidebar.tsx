import React from 'react';
import {
  Film,
  Home,
  ListMusic,
  ListOrdered,
  Music2,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import type { NavigationRoute } from '../../types/media';
import { Tooltip } from '../ui/Tooltip';

const NAV_ITEMS: {
  id: NavigationRoute;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'music', label: 'Music', icon: Music2 },
  { id: 'videos', label: 'Videos', icon: Film },
  { id: 'playlists', label: 'Playlists', icon: ListMusic },
  { id: 'queue', label: 'Play Queue', icon: ListOrdered },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar() {
  const { route, setRoute, isCompactWindow, effectiveSidebarCollapsed, toggleSidebar } = useAidem();
  const collapsed = effectiveSidebarCollapsed;

  return (
    <aside
      aria-label="Primary navigation"
      className="glass-panel relative z-20 flex flex-col shrink-0 border-r w-[var(--aidem-sidebar-width)] transition-[width] duration-200 ease-out overflow-hidden"
    >
      {/* Header Row: aligned to exact 40x40 center axis (px-4 + w-10 = center X 36px) */}
      <div className="flex items-center justify-between h-16 px-4 shrink-0">
        {!collapsed && (
          <button
            type="button"
            onClick={() => setRoute('home')}
            className="flex items-center gap-2.5 text-left overflow-hidden cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 rounded-lg"
          >
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
              className="shrink-0"
            >
              <rect
                x="1"
                y="1"
                width="22"
                height="22"
                rx="6"
                className="fill-blue-600 dark:fill-blue-500"
              />
              <path d="M9.5 7.75L16.25 12L9.5 16.25V7.75Z" fill="white" />
            </svg>
            <span className="text-[17px] font-semibold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
              Aidem
            </span>
          </button>
        )}

        <Tooltip
          label={
            isCompactWindow
              ? 'Expand available at wider window sizes'
              : collapsed
              ? 'Expand sidebar'
              : 'Collapse sidebar'
          }
          side="right"
          className="flex shrink-0"
        >
          <button
            type="button"
            disabled={isCompactWindow}
            onClick={toggleSidebar}
            aria-label={
              isCompactWindow
                ? 'Sidebar auto-collapsed for narrow window'
                : collapsed
                ? 'Expand sidebar'
                : 'Collapse sidebar'
            }
            className="inline-flex items-center justify-center h-10 w-10 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-45 disabled:cursor-not-allowed disabled:hover:bg-transparent transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
          >
            {collapsed ? (
              <PanelLeftOpen className="h-[18px] w-[18px]" />
            ) : (
              <PanelLeftClose className="h-[18px] w-[18px]" />
            )}
          </button>
        </Tooltip>
      </div>

      {/* Navigation Items — shared full-width structure and fixed 40x40 icon slot */}
      <nav className="flex-1 min-h-0 flex flex-col gap-1 px-4 py-2 overflow-y-auto overflow-x-hidden aidem-scroll">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = route === item.id;

          return (
            <Tooltip
              key={item.id}
              label={item.label}
              side="right"
              disabled={!collapsed}
              className="flex w-full shrink-0"
            >
              <button
                type="button"
                onClick={() => setRoute(item.id)}
                aria-current={active ? 'page' : undefined}
                aria-label={item.label}
                className={`group flex items-center w-full h-10 rounded-lg text-sm font-medium overflow-hidden transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
                  active
                    ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-500/16 dark:text-blue-300'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.045] dark:hover:bg-white/[0.055]'
                }`}
              >
                <span className="flex items-center justify-center h-10 w-10 shrink-0">
                  <Icon
                    className={`h-[18px] w-[18px] transition-colors ${
                      active
                        ? 'text-blue-600 dark:text-blue-400'
                        : 'text-slate-500 dark:text-slate-400 group-hover:text-slate-800 dark:group-hover:text-slate-200'
                    }`}
                  />
                </span>
                {!collapsed && (
                  <span className="truncate whitespace-nowrap pr-3 text-left">
                    {item.label}
                  </span>
                )}
              </button>
            </Tooltip>
          );
        })}
      </nav>

      {/* Subtle Footer Vision Line when expanded (padded clear of floating mini-player) */}
      {!collapsed && (
        <div className="px-5 py-4 pb-6 border-t border-slate-900/[0.06] dark:border-white/[0.06] shrink-0">
          <p className="text-xs text-slate-500 dark:text-slate-500 whitespace-nowrap truncate">
            Your media, your space.
          </p>
        </div>
      )}
    </aside>
  );
}
