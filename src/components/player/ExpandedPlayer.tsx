import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  Heart,
  ListOrdered,
  MoreHorizontal,
  Subtitles,
} from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import { getAvailabilityLabel, isMediaAvailable } from '../../utils/library';
import { Artwork } from '../ui/Artwork';
import { PortalPopover } from '../ui/PortalPopover';
import { Tooltip } from '../ui/Tooltip';
import { AddToPlaylistButton } from './AddToPlaylistButton';
import {
  TimelinePreview,
  TransportControls,
  VolumeControl,
} from './PlaybackControls';
import { QueuePopout } from './QueuePopout';

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 2];

export function ExpandedPlayer() {
  const {
    playerExpanded,
    setPlayerExpanded,
    selectedMedia,
    playbackContext,
    queuePopoutOpen,
    toggleQueuePopout,
    toggleFavorite,
    playbackSpeed,
    setPlaybackSpeed,
    getTrackArtworkUrl,
  } = useAidem();

  const [menuOpen, setMenuOpen] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!playerExpanded) {
      setMenuOpen(false);
    }
  }, [playerExpanded]);

  if (!playerExpanded || !selectedMedia) return null;

  const isVideo = selectedMedia.type === 'video';
  const available = isMediaAvailable(selectedMedia);
  const elapsedSec = isVideo ? selectedMedia.resumePositionSec : 0;
  const artworkUrl =
    selectedMedia.type === 'audio' ? getTrackArtworkUrl(selectedMedia) : undefined;

  const contextLabel =
    playbackContext.kind === 'album'
      ? `Album · ${playbackContext.label}`
      : playbackContext.kind === 'artist'
      ? `Artist · ${playbackContext.label}`
      : playbackContext.kind === 'playlist'
      ? `Playlist · ${playbackContext.label}`
      : playbackContext.kind === 'library'
      ? `Library · ${playbackContext.label}`
      : playbackContext.label;

  return (
    <div
      className="fixed inset-0 z-30 flex flex-col min-w-0 min-h-0 overflow-hidden text-white transition-opacity duration-200"
      style={
        isVideo
          ? {
              background:
                'radial-gradient(ellipse 80% 70% at 50% 45%, #161b26 0%, #090b10 72%, #050608 100%)',
            }
          : {
              background: `radial-gradient(ellipse 75% 65% at 50% 34%, ${
                selectedMedia.artwork?.primary ?? '#1b2434'
              } 0%, #0d1017 64%, #090b0f 100%)`,
            }
      }
      role="dialog"
      aria-modal="true"
      aria-label={isVideo ? 'Expanded video player' : 'Expanded music player'}
    >
      {/* Top Bar */}
      <div className="relative z-20 flex items-center justify-between gap-3 sm:gap-4 px-4 sm:px-6 h-14 sm:h-16 shrink-0">
        <div className="flex items-center gap-2 shrink-0">
          <Tooltip label="Minimize player" side="bottom">
            <button
              type="button"
              onClick={() => setPlayerExpanded(false)}
              aria-label="Minimize player"
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <ChevronDown className="h-5 w-5" />
            </button>
          </Tooltip>

          <Tooltip label="Play Queue" side="bottom">
            <button
              type="button"
              onClick={toggleQueuePopout}
              aria-label="Open play queue"
              aria-expanded={queuePopoutOpen}
              className={`inline-flex items-center justify-center h-9 w-9 rounded-lg transition-colors cursor-pointer ${
                queuePopoutOpen
                  ? 'bg-white/18 text-white'
                  : 'text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              <ListOrdered className="h-[18px] w-[18px]" />
            </button>
          </Tooltip>
        </div>

        <p className="hidden min-[480px]:block text-xs font-medium text-white/60 truncate min-w-0">
          {contextLabel}
        </p>

        {/* Right: Playback Speed Menu via PortalPopover */}
        <div className="shrink-0">
          <Tooltip label="Playback speed & options" side="bottom" disabled={menuOpen}>
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setMenuOpen((prev) => !prev)}
              aria-label="More playback options"
              aria-expanded={menuOpen}
              className="inline-flex items-center justify-center h-9 w-9 rounded-lg text-white/80 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>
          </Tooltip>

          <PortalPopover
            open={menuOpen}
            anchorRef={menuButtonRef}
            onClose={() => setMenuOpen(false)}
            placement="bottom-end"
            ariaLabel="Playback speed"
            className="w-60 rounded-xl border border-white/12 bg-[#141822]/96 backdrop-blur-2xl shadow-2xl p-2.5 text-xs text-slate-200"
          >
            <p className="text-[11px] text-slate-400 mb-2">Playback speed</p>
            <div className="grid grid-cols-5 gap-1">
              {SPEED_OPTIONS.map((speed) => (
                <button
                  key={speed}
                  type="button"
                  onClick={() => setPlaybackSpeed(speed)}
                  className={`h-7 rounded-md font-mono tabular-nums text-[11px] transition-colors cursor-pointer ${
                    playbackSpeed === speed
                      ? 'bg-blue-500 text-white'
                      : 'bg-white/[0.06] text-slate-300 hover:bg-white/[0.12]'
                  }`}
                >
                  {speed}×
                </button>
              ))}
            </div>
          </PortalPopover>
        </div>
      </div>

      {/* Unavailable Warning Strip */}
      {!available && (
        <div className="mx-4 sm:mx-6 mb-2 rounded-xl border border-amber-400/25 bg-amber-500/15 px-4 py-2.5 flex items-center gap-2.5 text-xs text-amber-100 shrink-0">
          <AlertTriangle className="h-4 w-4 text-amber-300 shrink-0" />
          <span className="min-w-0 break-words">
            {getAvailabilityLabel(selectedMedia.availability)}. Verify the original file location on disk before playing.
          </span>
        </div>
      )}

      {/* Main Content Area */}
      {isVideo ? (
        <div className="flex-1 flex flex-col min-h-0 min-w-0 px-4 sm:px-6 pb-4 sm:pb-6 overflow-y-auto aidem-scroll">
          <div className="flex-1 min-h-[160px] flex items-center justify-center py-2">
            <div className="w-full max-w-5xl">
              <Artwork
                palette={selectedMedia.artwork}
                aspect="video"
                rounded="xl"
                kind="video"
                className="w-full max-h-[calc(100vh-260px)] mx-auto shadow-2xl border-white/10"
              >
                <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent flex flex-col items-center justify-center text-center px-6">
                  <p className="text-sm font-medium text-white/90">
                    {available ? 'Video surface preview' : getAvailabilityLabel(selectedMedia.availability)}
                  </p>
                  <p className="mt-1 text-xs text-white/55 max-w-sm break-words">
                    {available
                      ? 'Playback rendering connects when the mpv desktop engine is integrated.'
                      : selectedMedia.filePath}
                  </p>
                </div>
              </Artwork>
            </div>
          </div>

          <div className="w-full max-w-5xl mx-auto mt-3 rounded-2xl border border-white/10 bg-white/[0.06] backdrop-blur-xl px-4 sm:px-5 py-3.5 space-y-2.5 shrink-0">
            <div className="flex flex-wrap items-center justify-between gap-3 min-w-0">
              <div className="min-w-[180px] flex-1">
                <h2 className="text-base font-semibold tracking-tight text-white truncate">
                  {selectedMedia.title}
                </h2>
                <p className="text-xs text-white/60 tabular-nums mt-0.5 flex items-center gap-x-2 gap-y-0.5 flex-wrap">
                  <span>
                    {selectedMedia.folderLabel} · {selectedMedia.resolution} ·{' '}
                    {selectedMedia.codec} · {selectedMedia.format} · {playbackSpeed}×
                  </span>
                  {selectedMedia.hasSubtitles && (
                    <span className="inline-flex items-center gap-1">
                      <Subtitles className="h-3.5 w-3.5" />
                      <span>{selectedMedia.subtitleLanguages.join(', ')}</span>
                    </span>
                  )}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0 max-w-full">
                <AddToPlaylistButton
                  item={selectedMedia}
                  tone="light"
                  placement="top-right"
                  tooltipSide="top"
                />
                <VolumeControl tone="light" widthClass="w-[144px] sm:w-[176px]" showValue />
              </div>
            </div>

            <TimelinePreview
              elapsedSec={elapsedSec}
              durationSec={selectedMedia.durationSec}
              tone="light"
            />

            <div className="flex items-center justify-center pt-0.5">
              <TransportControls size="lg" tone="light" />
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-0 min-w-0 flex items-center justify-center px-4 sm:px-8 pb-5 sm:pb-7 overflow-y-auto aidem-scroll">
          <div className="w-full max-w-[460px] flex flex-col items-center">
            <Artwork
              palette={selectedMedia.artwork}
              imageUrl={artworkUrl}
              alt={selectedMedia.album}
              aspect="square"
              rounded="xl"
              kind="audio"
              className="w-[min(100%,clamp(180px,36vh,336px))] shadow-[0_24px_70px_rgba(0,0,0,0.55)] border-white/12 shrink-0"
            />

            <div className="w-full mt-5 sm:mt-6 flex items-start justify-between gap-4 min-w-0">
              <div className="min-w-0 flex-1 space-y-1">
                <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-white leading-snug break-words">
                  {selectedMedia.title}
                </h2>
                <p className="text-sm text-white/80 leading-snug break-words">
                  {selectedMedia.artist}
                  <span className="text-white/40 mx-1.5" aria-hidden="true">·</span>
                  {selectedMedia.album}
                </p>
                <p className="text-xs font-mono text-white/55 tabular-nums pt-0.5">
                  {selectedMedia.format}
                  {selectedMedia.bitrateKbps > 0 ? ` · ${selectedMedia.bitrateKbps} kbps` : ''}
                  {` · ${playbackSpeed}×`}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0 pt-0.5">
                <AddToPlaylistButton
                  item={selectedMedia}
                  tone="light"
                  placement="top-right"
                  tooltipSide="top"
                />
                <Tooltip label={selectedMedia.isFavorite ? 'Remove favorite' : 'Favorite'}>
                  <button
                    type="button"
                    onClick={() => toggleFavorite(selectedMedia.id)}
                    aria-label={selectedMedia.isFavorite ? 'Remove favorite' : 'Add favorite'}
                    className={`inline-flex items-center justify-center h-9 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                      selectedMedia.isFavorite
                        ? 'text-rose-400 bg-rose-500/15'
                        : 'text-white/70 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    <Heart className={`h-[18px] w-[18px] ${selectedMedia.isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </Tooltip>
              </div>
            </div>

            <TimelinePreview
              elapsedSec={elapsedSec}
              durationSec={selectedMedia.durationSec}
              tone="light"
              className="mt-4 sm:mt-5"
            />

            <div className="mt-3 sm:mt-4">
              <TransportControls size="lg" tone="light" />
            </div>

            <div className="mt-4 w-full flex items-center justify-center">
              <VolumeControl tone="light" widthClass="w-full max-w-[230px]" showValue />
            </div>
          </div>
        </div>
      )}

      <QueuePopout />
    </div>
  );
}
