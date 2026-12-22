import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  GripVertical,
  ListOrdered,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import { formatDuration, formatDurationVerbose } from '../../utils/format';
import { getAvailabilityLabel, isMediaAvailable } from '../../utils/library';
import { PlaylistNameModal } from '../modals/PlaylistNameModal';
import { Artwork } from '../ui/Artwork';
import { Button } from '../ui/Button';
import { Tooltip } from '../ui/Tooltip';
import { AddToPlaylistButton } from './AddToPlaylistButton';

export function QueuePopout() {
  const {
    queuePopoutOpen,
    setQueuePopoutOpen,
    selectedMedia,
    playbackContext,
    queue,
    getMediaById,
    getTrackArtworkUrl,
    selectMedia,
    moveQueueItem,
    reorderQueueItems,
    removeFromQueue,
    clearQueue,
    saveQueueAsPlaylist,
    createPlaylistAndAddItem,
  } = useAidem();

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const upcomingItems = useMemo(() => queue, [queue]);

  const playableCount = useMemo(
    () => upcomingItems.filter((item) => isMediaAvailable(getMediaById(item.mediaId))).length,
    [upcomingItems, getMediaById]
  );

  const unresolvedCount = upcomingItems.length - playableCount;

  const totalDurationSec = useMemo(
    () =>
      upcomingItems.reduce((sum, item) => {
        const media = getMediaById(item.mediaId);
        return sum + (media && isMediaAvailable(media) ? media.durationSec : 0);
      }, 0),
    [upcomingItems, getMediaById]
  );

  if (!queuePopoutOpen) return null;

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

  const canSaveAsPlaylist = queue.length > 0 || Boolean(selectedMedia);

  const resetDrag = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  return (
    <>
      <div
        className="fixed inset-0 z-40 bg-black/25"
        onClick={() => setQueuePopoutOpen(false)}
        aria-hidden="true"
      />

      <aside
        role="dialog"
        aria-label="Playback queue"
        className="fixed top-14 sm:top-20 left-3 sm:left-6 bottom-3 sm:bottom-6 z-40 w-[calc(100vw-1.5rem)] sm:w-[calc(100vw-3rem)] max-w-[400px] rounded-2xl border border-white/14 bg-[#12161f]/92 backdrop-blur-2xl shadow-2xl flex flex-col overflow-hidden text-slate-100"
      >
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold tracking-tight text-white">
              Play Queue
            </h3>
            <p className="text-xs text-slate-400 tabular-nums mt-0.5 truncate">
              {contextLabel}
              {upcomingItems.length > 0
                ? ` · ${playableCount} playable${unresolvedCount > 0 ? ` · ${unresolvedCount} unavailable` : ''}${totalDurationSec > 0 ? ` · ${formatDurationVerbose(totalDurationSec)}` : ''}`
                : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setQueuePopoutOpen(false)}
            aria-label="Close queue overlay"
            className="inline-flex items-center justify-center h-8 w-8 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto aidem-scroll p-4 space-y-5">
          {/* Currently Selected Item */}
          {selectedMedia && (
            <div>
              <p className="text-xs font-medium text-slate-400 mb-2 px-1">
                Currently Playing
              </p>
              <div
                className={`flex items-center gap-3 p-2.5 rounded-xl border ${
                  isMediaAvailable(selectedMedia)
                    ? 'bg-blue-500/18 border-blue-400/25'
                    : 'bg-amber-500/14 border-amber-400/30'
                }`}
              >
                <Artwork
                  palette={selectedMedia.artwork}
                  imageUrl={
                    selectedMedia.type === 'audio'
                      ? getTrackArtworkUrl(selectedMedia)
                      : undefined
                  }
                  alt={selectedMedia.title}
                  aspect={selectedMedia.type === 'video' ? 'video' : 'square'}
                  rounded="md"
                  kind={selectedMedia.type === 'video' ? 'video' : 'audio'}
                  className={selectedMedia.type === 'video' ? 'w-14 shrink-0' : 'w-11 shrink-0'}
                />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-white truncate">
                    {selectedMedia.title}
                  </p>
                  <p
                    className={`text-xs truncate mt-0.5 ${
                      isMediaAvailable(selectedMedia)
                        ? 'text-blue-200/80'
                        : 'text-amber-300'
                    }`}
                  >
                    {!isMediaAvailable(selectedMedia)
                      ? getAvailabilityLabel(selectedMedia.availability)
                      : selectedMedia.type === 'audio'
                      ? `${selectedMedia.artist} · ${selectedMedia.album}`
                      : `${selectedMedia.folderLabel} · ${selectedMedia.resolution}`}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <span className="text-[11px] font-mono tabular-nums text-blue-200">
                    {formatDuration(selectedMedia.durationSec)}
                  </span>
                  <AddToPlaylistButton
                    item={selectedMedia}
                    tone="light"
                    size="sm"
                    placement="bottom-right"
                    tooltipSide="bottom"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Upcoming Queue Items */}
          <div>
            <p className="text-xs font-medium text-slate-400 mb-2 px-1">
              Upcoming
            </p>

            {upcomingItems.length === 0 ? (
              <div className="flex flex-col items-center justify-center text-center py-10 px-4 rounded-xl border border-dashed border-white/12 bg-white/[0.02]">
                <ListOrdered className="h-5 w-5 text-slate-500 mb-2" />
                <p className="text-xs font-medium text-slate-300">
                  No upcoming media
                </p>
              </div>
            ) : (
              <div className="space-y-1">
                {upcomingItems.map((qItem, idx) => {
                  const media = getMediaById(qItem.mediaId);
                  const available = isMediaAvailable(media);
                  const prevSameSection =
                    idx > 0 && upcomingItems[idx - 1].section === qItem.section;
                  const nextSameSection =
                    idx < upcomingItems.length - 1 &&
                    upcomingItems[idx + 1].section === qItem.section;
                  const isDragged = draggedId === qItem.id;
                  const isDragOver = dragOverId === qItem.id && draggedId !== qItem.id;

                  return (
                    <div
                      key={qItem.id}
                      draggable
                      onDragStart={(e) => {
                        setDraggedId(qItem.id);
                        e.dataTransfer.effectAllowed = 'move';
                        e.dataTransfer.setData('text/plain', qItem.id);
                      }}
                      onDragOver={(e) => {
                        if (!draggedId || draggedId === qItem.id) return;
                        e.preventDefault();
                        e.dataTransfer.dropEffect = 'move';
                        if (dragOverId !== qItem.id) setDragOverId(qItem.id);
                      }}
                      onDragLeave={() => {
                        if (dragOverId === qItem.id) setDragOverId(null);
                      }}
                      onDrop={(e) => {
                        e.preventDefault();
                        if (draggedId) {
                          reorderQueueItems(draggedId, qItem.id);
                        }
                        resetDrag();
                      }}
                      onDragEnd={resetDrag}
                      onClick={() => {
                        if (media) selectMedia(media, playbackContext);
                      }}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || e.key === ' ') && media) {
                          e.preventDefault();
                          selectMedia(media, playbackContext);
                        }
                      }}
                      className={`group flex items-center gap-2 rounded-xl px-2 py-2 transition-colors cursor-pointer border ${
                        isDragOver
                          ? 'border-blue-400/70 bg-blue-500/15'
                          : 'border-transparent hover:bg-white/[0.06]'
                      } ${isDragged ? 'opacity-45' : ''} ${!available ? 'opacity-70' : ''}`}
                    >
                      <span
                        aria-hidden="true"
                        className="text-slate-500 group-hover:text-slate-300 cursor-grab active:cursor-grabbing shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <GripVertical className="h-3.5 w-3.5" />
                      </span>

                      {media ? (
                        <Artwork
                          palette={media.artwork}
                          imageUrl={
                            media.type === 'audio' ? getTrackArtworkUrl(media) : undefined
                          }
                          aspect={media.type === 'video' ? 'video' : 'square'}
                          rounded="md"
                          kind={media.type === 'video' ? 'video' : 'audio'}
                          className={media.type === 'audio' ? 'w-9 shrink-0' : 'w-12 shrink-0'}
                        />
                      ) : (
                        <div className="h-9 w-9 rounded-md border border-dashed border-amber-400/35 bg-amber-500/10 flex items-center justify-center text-amber-300 shrink-0">
                          <AlertTriangle className="h-4 w-4" />
                        </div>
                      )}

                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-100 truncate">
                          {media ? media.title : 'Missing library item'}
                        </p>
                        <p
                          className={`text-[11px] truncate tabular-nums ${
                            available ? 'text-slate-400' : 'text-amber-300'
                          }`}
                        >
                          {!media
                            ? 'Reference kept for recovery'
                            : !available
                            ? getAvailabilityLabel(media.availability)
                            : media.type === 'audio'
                            ? `${media.artist} · ${media.album} · ${formatDuration(media.durationSec)}`
                            : `${media.folderLabel} · ${media.resolution} · ${formatDuration(media.durationSec)}`}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-0.5 shrink-0"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {media && (
                          <AddToPlaylistButton
                            item={media}
                            tone="light"
                            size="sm"
                            placement="bottom-right"
                            tooltipSide="bottom"
                          />
                        )}
                        <Tooltip label="Move up" side="bottom">
                          <button
                            type="button"
                            disabled={!prevSameSection}
                            onClick={() => moveQueueItem(qItem.id, 'up')}
                            aria-label="Move item up"
                            className="inline-flex items-center justify-center h-6 w-6 rounded text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="h-3 w-3" />
                          </button>
                        </Tooltip>
                        <Tooltip label="Move down" side="bottom">
                          <button
                            type="button"
                            disabled={!nextSameSection}
                            onClick={() => moveQueueItem(qItem.id, 'down')}
                            aria-label="Move item down"
                            className="inline-flex items-center justify-center h-6 w-6 rounded text-slate-400 hover:text-white disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="h-3 w-3" />
                          </button>
                        </Tooltip>
                        <Tooltip label="Remove" side="bottom">
                          <button
                            type="button"
                            onClick={() => removeFromQueue(qItem.id)}
                            aria-label="Remove item from queue"
                            className="inline-flex items-center justify-center h-6 w-6 rounded text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        </Tooltip>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {canSaveAsPlaylist && (
          <div className="px-4 py-3 border-t border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 bg-black/15">
            <Button
              variant="secondary"
              size="sm"
              className="bg-white/[0.08] hover:bg-white/[0.14] text-slate-100 border-white/12"
              onClick={() => setSaveModalOpen(true)}
            >
              <Save className="h-3.5 w-3.5" />
              <span>Save as Playlist</span>
            </Button>
            {queue.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="text-slate-400 hover:text-rose-300 hover:bg-rose-500/10"
                onClick={clearQueue}
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Queue</span>
              </Button>
            )}
          </div>
        )}
      </aside>

      <PlaylistNameModal
        open={saveModalOpen}
        mode="save-queue"
        onClose={() => setSaveModalOpen(false)}
        onSubmit={(name) => {
          if (queue.length > 0) {
            saveQueueAsPlaylist(name);
          } else if (selectedMedia) {
            createPlaylistAndAddItem(name, selectedMedia);
          }
        }}
      />
    </>
  );
}
