import React, { useRef, useState } from 'react';
import {
  ChevronUp,
  Heart,
  ListPlus,
  Maximize2,
  MoreHorizontal,
} from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import { getAvailabilityLabel, isMediaAvailable } from '../../utils/library';
import {
  TimelinePreview,
  TransportControls,
  VolumeControl,
} from '../player/PlaybackControls';
import { Artwork } from '../ui/Artwork';
import { PortalPopover } from '../ui/PortalPopover';
import { Tooltip } from '../ui/Tooltip';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function MiniPlayer() {
  const {
    selectedMedia,
    setPlayerExpanded,
    playbackSpeed,
    setPlaybackSpeed,
    playlists,
    addItemToPlaylist,
    addToQueue,
    toggleFavorite,
    getTrackArtworkUrl,
  } = useAidem();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  const selectedAvailable = selectedMedia ? isMediaAvailable(selectedMedia) : true;
  const artworkUrl =
    selectedMedia && selectedMedia.type === 'audio'
      ? getTrackArtworkUrl(selectedMedia)
      : undefined;

  const subtitle = selectedMedia
    ? !selectedAvailable
      ? getAvailabilityLabel(selectedMedia.availability)
      : selectedMedia.type === 'audio'
      ? `${selectedMedia.artist} · ${selectedMedia.album}`
      : `${selectedMedia.folderLabel} · ${selectedMedia.resolution}`
    : 'Select an item from your library';

  const elapsedSec =
    selectedMedia && selectedMedia.type === 'video' ? selectedMedia.resumePositionSec : 0;

  return (
    <div className="@container/player absolute inset-x-0 bottom-3.5 @min-[680px]/shell:bottom-4 z-20 flex justify-center px-3.5 @min-[680px]/shell:px-5 @min-[960px]/shell:px-6 pointer-events-none">
      <footer
        aria-label="Media player bar"
        className="glass-panel pointer-events-auto relative w-full max-w-[1080px] min-h-[72px] rounded-2xl border border-slate-900/10 dark:border-white/[0.12] shadow-[0_16px_44px_rgba(15,23,42,0.16)] dark:shadow-[0_20px_56px_rgba(0,0,0,0.56)] px-3.5 @min-[680px]/player:px-4 @min-[920px]/player:px-5 py-2.5 flex flex-col gap-1.5"
      >
        <div className="flex items-center gap-2.5 @min-[680px]/player:gap-4 @min-[920px]/player:gap-5 w-full min-w-0">
          {/* Left: Selected Media Info — click artwork/area to expand */}
          <div className="flex items-center gap-2.5 min-w-0 flex-1 @min-[680px]/player:flex-none @min-[680px]/player:w-[190px] @min-[920px]/player:w-[240px]">
            {selectedMedia ? (
              <button
                type="button"
                onClick={() => setPlayerExpanded(true)}
                aria-label={`Expand player for ${selectedMedia.title}`}
                className="group/artwork flex items-center gap-2.5 @min-[680px]/player:gap-3 min-w-0 flex-1 text-left rounded-lg p-1 -ml-1 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
              >
                <div className="relative shrink-0 overflow-hidden rounded-md">
                  <Artwork
                    palette={selectedMedia.artwork}
                    imageUrl={artworkUrl}
                    alt={selectedMedia.title}
                    aspect={selectedMedia.type === 'video' ? 'video' : 'square'}
                    rounded="md"
                    kind={selectedMedia.type === 'video' ? 'video' : 'audio'}
                    className={
                      selectedMedia.type === 'video'
                        ? 'w-12 @min-[680px]/player:w-16'
                        : 'w-10 @min-[680px]/player:w-11'
                    }
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 rounded-md bg-black/45 opacity-0 group-hover/artwork:opacity-100 group-focus-visible/artwork:opacity-100 transition-opacity duration-150"
                  >
                    <span className="absolute top-1 right-1 inline-flex items-center justify-center h-4 w-4 rounded-full bg-black/55 text-white">
                      <ChevronUp className="h-3 w-3" strokeWidth={2.5} />
                    </span>
                  </span>
                </div>
                <div className="min-w-0">
                  <p
                    className={`text-sm font-medium truncate ${
                      selectedAvailable
                        ? 'text-slate-900 dark:text-slate-100'
                        : 'text-amber-700 dark:text-amber-300'
                    }`}
                  >
                    {selectedMedia.title}
                  </p>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      selectedAvailable
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-amber-600/90 dark:text-amber-400/90'
                    }`}
                  >
                    {subtitle}
                  </p>
                </div>
              </button>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                No media selected
              </p>
            )}
          </div>

          {/* Center: Shared Transport Controls + Progress Bar */}
          <div className="shrink-0 @min-[680px]/player:flex-1 flex flex-col items-center justify-center @min-[680px]/player:max-w-lg @min-[680px]/player:mx-auto min-w-0">
            <TransportControls size="sm" tone="auto" />
            <TimelinePreview
              elapsedSec={elapsedSec}
              durationSec={selectedMedia?.durationSec ?? 0}
              tone="auto"
              className="hidden @min-[680px]/player:flex mt-1"
            />
          </div>

          {/* Right: Volume + Expand + Three-Dot More Options */}
          <div className="flex items-center justify-end gap-1 @min-[680px]/player:gap-1.5 @min-[920px]/player:gap-2 w-auto @min-[680px]/player:w-[180px] @min-[920px]/player:w-[228px] shrink-0">
            <div className="hidden @min-[680px]/player:flex min-w-0 flex-1 justify-end">
              <VolumeControl tone="auto" widthClass="w-full max-w-[152px]" />
            </div>

          <Tooltip label="Expand player" side="top">
            <button
              type="button"
              disabled={!selectedMedia}
              onClick={() => setPlayerExpanded(true)}
              aria-label="Expand player"
              className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-40 transition-colors cursor-pointer"
            >
              <Maximize2 className="h-4 w-4" />
            </button>
          </Tooltip>

          {/* More Options Popout Menu rendered via PortalPopover */}
          <Tooltip label="More options" side="top" disabled={menuOpen}>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="More playback options"
              aria-expanded={menuOpen}
              className={`inline-flex items-center justify-center h-8 w-8 rounded-lg transition-colors cursor-pointer ${
                menuOpen
                  ? 'bg-slate-900/[0.08] dark:bg-white/[0.11] text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
              }`}
            >
              <MoreHorizontal className="h-4 w-4" />
            </button>
          </Tooltip>

          <PortalPopover
            open={menuOpen}
            anchorRef={menuButtonRef}
            onClose={() => setMenuOpen(false)}
            placement="top-end"
            offset={12}
            ariaLabel="Playback options"
            className="w-64 rounded-xl border border-slate-900/12 dark:border-white/12 bg-white/96 dark:bg-[#141822]/96 backdrop-blur-2xl shadow-2xl p-2 text-xs text-slate-700 dark:text-slate-200"
          >
            {/* Volume fallback when inline volume slider is hidden on narrow desktop windows */}
            <div className="min-[752px]:hidden px-2.5 pt-1.5 pb-2.5 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Volume
              </p>
              <VolumeControl tone="auto" widthClass="w-full" showValue />
            </div>

            {/* Playback Speed */}
            <div className="px-2.5 pt-1.5 pb-2.5 border-b border-slate-900/[0.07] dark:border-white/[0.08]">
              <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-2">
                Playback speed
              </p>
              <div className="grid grid-cols-5 gap-1">
                {SPEED_OPTIONS.map((speed) => (
                  <button
                    key={speed}
                    type="button"
                    onClick={() => setPlaybackSpeed(speed)}
                    className={`h-7 rounded-md font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                      playbackSpeed === speed
                        ? 'bg-blue-600 dark:bg-blue-500 text-white'
                        : 'bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 hover:bg-slate-900/[0.09] dark:hover:bg-white/[0.12]'
                    }`}
                  >
                    {speed}×
                  </button>
                ))}
              </div>
            </div>

            {/* Quick Actions */}
            {selectedMedia && (
              <div className="py-1.5 border-b border-slate-900/[0.07] dark:border-white/[0.08] space-y-0.5">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setPlayerExpanded(true);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5 text-slate-400" />
                  <span>Expand player</span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  disabled={!selectedAvailable}
                  onClick={() => {
                    addToQueue(selectedMedia);
                    setMenuOpen(false);
                  }}
                  className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] disabled:opacity-45 transition-colors cursor-pointer"
                >
                  <ListPlus className="h-3.5 w-3.5 text-slate-400" />
                  <span>Add to Up Next queue</span>
                </button>

                {selectedMedia.type === 'audio' && (
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      toggleFavorite(selectedMedia.id);
                      setMenuOpen(false);
                    }}
                    className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <Heart
                      className={`h-3.5 w-3.5 ${
                        selectedMedia.isFavorite
                          ? 'text-rose-500 fill-current'
                          : 'text-slate-400'
                      }`}
                    />
                    <span>
                      {selectedMedia.isFavorite
                        ? 'Remove from favorites'
                        : 'Add to favorites'}
                    </span>
                  </button>
                )}
              </div>
            )}

            {/* Add current media to playlist */}
            {selectedMedia && (
              <div className="px-2.5 pt-2 pb-1">
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Add to playlist
                </p>
                {playlists.length === 0 ? (
                  <p className="text-[11px] text-slate-400 py-1">No playlists created yet.</p>
                ) : (
                  <div className="max-h-32 overflow-y-auto aidem-scroll space-y-0.5">
                    {playlists.map((pl) => (
                      <button
                        key={pl.id}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          addItemToPlaylist(pl.id, selectedMedia);
                          setMenuOpen(false);
                        }}
                        className="w-full text-left px-2 py-1.5 rounded-md text-xs text-slate-700 dark:text-slate-200 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.08] truncate cursor-pointer"
                      >
                        {pl.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </PortalPopover>
          </div>
        </div>

        {/* Slim full-width progress bar on narrow desktop windows */}
        <TimelinePreview
          elapsedSec={elapsedSec}
          durationSec={selectedMedia?.durationSec ?? 0}
          tone="auto"
          className="flex @min-[680px]/player:hidden"
        />
      </footer>
    </div>
  );
}
