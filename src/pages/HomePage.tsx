import React, { useMemo } from 'react';
import { AlertCircle, ArrowRight, Film, ListMusic, Music2, RefreshCw } from 'lucide-react';
import { Artwork } from '../components/ui/Artwork';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { SectionHeader } from '../components/ui/SectionHeader';
import { useAidem } from '../context/AidemContext';
import {
  compareDateTimestamps,
  formatDuration,
  formatRelativeDate,
} from '../utils/format';
import { getAvailabilityLabel, isMediaAvailable } from '../utils/library';

export function HomePage() {
  const {
    tracks,
    videos,
    playlists,
    libraryLoading,
    libraryError,
    refreshLibrary,
    getTrackArtworkUrl,
    selectMedia,
    setRoute,
    openPlaylist,
  } = useAidem();

  const recentMusic = useMemo(
    () =>
      tracks
        .filter((t) => t.lastPlayed)
        .sort((a, b) => compareDateTimestamps(b.lastPlayed, a.lastPlayed))
        .slice(0, 4),
    [tracks]
  );

  const recentVideos = useMemo(
    () =>
      videos
        .filter((v) => v.lastPlayed)
        .sort((a, b) => compareDateTimestamps(b.lastPlayed, a.lastPlayed))
        .slice(0, 3),
    [videos]
  );

  const recentlyAdded = useMemo(() => {
    const combined = [...tracks, ...videos];
    return combined
      .sort((a, b) => compareDateTimestamps(b.dateAdded, a.dateAdded))
      .slice(0, 6);
  }, [tracks, videos]);

  if (libraryError) {
    return (
      <div className="max-w-[1280px] mx-auto">
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose-500" />}
          title="Could not load your library"
          description={libraryError}
          action={
            <Button variant="secondary" size="sm" onClick={() => void refreshLibrary()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          }
        />
      </div>
    );
  }

  if (libraryLoading && tracks.length === 0 && videos.length === 0) {
    return (
      <div className="max-w-[1280px] mx-auto glass-card rounded-2xl p-12 text-center text-sm text-slate-500 dark:text-slate-400">
        Loading your local media library…
      </div>
    );
  }

  return (
    <div className="space-y-10 max-w-[1280px] mx-auto">
      {/* Recently Played Music */}
      {recentMusic.length > 0 && (
        <section>
          <SectionHeader
            title="Recently Played Music"
            action={
              <button
                type="button"
                onClick={() => setRoute('music')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <span>View all</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="grid grid-cols-2 @min-[860px]/main:grid-cols-4 gap-3.5 @min-[860px]/main:gap-4">
            {recentMusic.map((track) => {
              const available = isMediaAvailable(track);
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => selectMedia(track)}
                  className={`group glass-card rounded-xl p-3 text-left transition-colors hover:bg-white/85 dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
                    !available ? 'opacity-65' : ''
                  }`}
                >
                  <Artwork
                    palette={track.artwork}
                    imageUrl={getTrackArtworkUrl(track)}
                    alt={track.album}
                    rounded="lg"
                    className="w-full"
                  />
                  <div className="mt-3 min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {track.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {available ? track.artist : getAvailabilityLabel(track.availability)}
                    </p>
                    <p className="mt-1 text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                      {track.format} · {formatDuration(track.durationSec)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Recently Played Videos */}
      {recentVideos.length > 0 && (
        <section>
          <SectionHeader
            title="Recently Played Videos"
            action={
              <button
                type="button"
                onClick={() => setRoute('videos')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <span>Open Videos</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="grid grid-cols-1 @min-[580px]/main:grid-cols-2 @min-[860px]/main:grid-cols-3 gap-4">
            {recentVideos.map((video) => {
              const available = isMediaAvailable(video);
              const pct =
                video.resumePositionSec > 0
                  ? Math.min(100, Math.round((video.resumePositionSec / video.durationSec) * 100))
                  : 0;
              return (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => selectMedia(video)}
                  className={`group glass-card rounded-xl p-3 text-left transition-colors hover:bg-white/85 dark:hover:bg-white/[0.06] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
                    !available ? 'opacity-65' : ''
                  }`}
                >
                  <Artwork palette={video.artwork} aspect="video" rounded="lg" kind="video">
                    {pct > 0 && (
                      <div className="absolute bottom-0 inset-x-0 h-1 bg-black/35">
                        <div className="h-full bg-blue-400" style={{ width: `${pct}%` }} />
                      </div>
                    )}
                  </Artwork>
                  <div className="mt-3 min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {video.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                      {available
                        ? `${video.folderLabel} · ${video.resolution} · ${formatDuration(video.durationSec)}`
                        : getAvailabilityLabel(video.availability)}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Split Lower Row: Recently Added + Quick Access Playlists */}
      <div className="grid grid-cols-1 @min-[880px]/main:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-7 @min-[880px]/main:gap-8 items-start">
        <section>
          <SectionHeader title="Recently Added" />
          {recentlyAdded.length === 0 ? (
            <EmptyState
              icon={<Music2 className="h-5 w-5" />}
              title="No media indexed yet"
              description="Configure local music and video folders in Settings when Electron is connected."
            />
          ) : (
            <div className="divide-y divide-slate-900/[0.07] dark:divide-white/[0.07] border-t border-b border-slate-900/[0.07] dark:border-white/[0.07]">
              {recentlyAdded.map((item) => {
                const isAudio = item.type === 'audio';
                const available = isMediaAvailable(item);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => selectMedia(item)}
                    className={`w-full flex items-center gap-3 py-2.5 px-2 text-left hover:bg-slate-900/[0.035] dark:hover:bg-white/[0.04] transition-colors cursor-pointer ${
                      !available ? 'opacity-65' : ''
                    }`}
                  >
                    <Artwork
                      palette={item.artwork}
                      imageUrl={item.type === 'audio' ? getTrackArtworkUrl(item) : undefined}
                      alt={item.title}
                      aspect={isAudio ? 'square' : 'video'}
                      rounded="md"
                      kind={isAudio ? 'audio' : 'video'}
                      className={isAudio ? 'w-10 shrink-0' : 'w-14 shrink-0'}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </p>
                      <p
                        className={`text-xs truncate ${
                          available
                            ? 'text-slate-500 dark:text-slate-400'
                            : 'text-amber-600 dark:text-amber-400/90'
                        }`}
                      >
                        {!available
                          ? getAvailabilityLabel(item.availability)
                          : isAudio
                          ? `${item.artist} · ${item.album}`
                          : `${item.folderLabel} · ${item.resolution}`}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      <span className="hidden @min-[580px]/main:inline">
                        {formatRelativeDate(item.dateAdded)}
                      </span>
                      <span className="font-mono w-12 text-right">
                        {formatDuration(item.durationSec)}
                      </span>
                      {isAudio ? (
                        <Music2 className="h-3.5 w-3.5 text-slate-400 hidden @min-[480px]/main:block" />
                      ) : (
                        <Film className="h-3.5 w-3.5 text-slate-400 hidden @min-[480px]/main:block" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        <section>
          <SectionHeader
            title="Quick Access Playlists"
            action={
              <button
                type="button"
                onClick={() => setRoute('playlists')}
                className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
              >
                <span>All playlists</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            }
          />
          <div className="space-y-2.5">
            {playlists.slice(0, 4).map((playlist) => {
              const playableCount = playlist.items.reduce((count, entry) => {
                const media =
                  tracks.find((t) => t.id === entry.mediaId) ??
                  videos.find((v) => v.id === entry.mediaId);
                return media && isMediaAvailable(media) ? count + 1 : count;
              }, 0);
              const missingCount = playlist.items.length - playableCount;
              return (
                <button
                  key={playlist.id}
                  type="button"
                  onClick={() => openPlaylist(playlist.id)}
                  className="w-full glass-card rounded-xl px-4 py-3 flex items-center gap-3 text-left hover:bg-white/85 dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-center h-9 w-9 rounded-lg bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 shrink-0">
                    <ListMusic className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {playlist.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {playableCount} {playableCount === 1 ? 'item' : 'items'}
                      {missingCount > 0 ? ` · ${missingCount} missing` : ''}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-slate-400 shrink-0" />
                </button>
              );
            })}
          </div>
        </section>
      </div>
    </div>
  );
}
