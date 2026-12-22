import React from 'react';
import { MiniPlayer } from './components/layout/MiniPlayer';
import { Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { ExpandedPlayer } from './components/player/ExpandedPlayer';
import { GlobalSearchModal } from './components/ui/GlobalSearchModal';
import { Toast } from './components/ui/Toast';
import { AidemProvider, useAidem } from './context/AidemContext';
import { HomePage } from './pages/HomePage';
import { MusicPage } from './pages/MusicPage';
import { PlayQueuePage } from './pages/PlayQueuePage';
import { PlaylistsPage } from './pages/PlaylistsPage';
import { SettingsPage } from './pages/SettingsPage';
import { VideosPage } from './pages/VideosPage';

function AidemShell() {
  const { route, effectiveSidebarCollapsed } = useAidem();

  const renderPage = () => {
    switch (route) {
      case 'home':
        return <HomePage />;
      case 'music':
        return <MusicPage />;
      case 'videos':
        return <VideosPage />;
      case 'playlists':
        return <PlaylistsPage />;
      case 'queue':
        return <PlayQueuePage />;
      case 'settings':
        return <SettingsPage />;
      default:
        return <HomePage />;
    }
  };

  const shellVars = {
    '--aidem-sidebar-width': effectiveSidebarCollapsed ? '72px' : '236px',
  } as React.CSSProperties;

  return (
    <div
      style={shellVars}
      className="aidem-backdrop h-screen w-screen overflow-hidden flex flex-col text-slate-900 dark:text-slate-100"
    >
      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />
        <div className="@container/shell relative flex flex-col flex-1 min-w-0 min-h-0">
          <TopBar />
          <main className="@container/main flex-1 min-w-0 overflow-y-auto overflow-x-hidden aidem-scroll px-4 @min-[680px]/shell:px-5 @min-[960px]/shell:px-6 pt-4 @min-[680px]/shell:pt-5 pb-36 @min-[680px]/shell:pb-32">
            {renderPage()}
          </main>
          <MiniPlayer />
        </div>
      </div>

      <ExpandedPlayer />
      <GlobalSearchModal />
      <Toast />
    </div>
  );
}

export default function App() {
  return (
    <AidemProvider>
      <AidemShell />
    </AidemProvider>
  );
}
