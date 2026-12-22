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
import { PlaylistNameModal } from '../components/modals/PlaylistNameModal';
import { AddToPlaylistButton } from '../components/player/AddToPlaylistButton';
import { Artwork } from '../components/ui/Artwork';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { SectionHeader } from '../components/ui/SectionHeader';
import { Tooltip } from '../components/ui/Tooltip';
import { useAidem } from '../context/AidemContext';
import type { QueueItem } from '../types/media';
import { formatDuration, formatDurationVerbose } from '../utils/format';
import { getAvailabilityLabel, isMediaAvailable } from '../utils/library';

export function PlayQueuePage() {
  const {
    selectedMedia,
    playbackContext,
    queue,
    getMediaById,
    getTrackArtworkUrl,
    selectMedia,
    moveQueueItem,
    reorderQueueItems,
    setQueueItemSection,
    removeFromQueue,
    clearQueue,
    saveQueueAsPlaylist,
    createPlaylistAndAddItem,
    setRoute,
  } = useAidem();

  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);

  const upNext = useMemo(() => queue.filter((q) => q.section === 'up-next'), [queue]);
  const playLater = useMemo(() => queue.filter((q) => q.section === 'play-later'), [queue]);

  const playableCount = useMemo(
    () => queue.filter((item) => isMediaAvailable(getMediaById(item.mediaId))).length,
    [queue, getMediaById]
  );
  const unavailableCount = queue.length - playableCount;

  const totalDurationSec = useMemo(
    () =>
      queue.reduce((sum, item) => {
        const media = getMediaById(item.mediaId);
        return sum + (media && isMediaAvailable(media) ? media.durationSec : 0);
      }, 0),
    [queue, getMediaById]
  );

  const contextLabel =
    playbackContext.kind === 'album'
      ? `Playing from album · ${playbackContext.label}`
      : playbackContext.kind === 'artist'
      ? `Playing from artist · ${playbackContext.label}`
      : playbackContext.kind === 'playlist'
      ? `Playing from playlist · ${playbackContext.label}`
      : playbackContext.kind === 'library'
      ? `Playing from library · ${playbackContext.label}`
      : playbackContext.label;

  const resetDrag = () => {
    setDraggedId(null);
    setDragOverId(null);
  };

  const renderSection = (title: string, items: QueueItem[], section: 'up-next' | 'play-later') => {
    if (items.length === 0) return null;

    return (
      <section>
        <SectionHeader
          title={title}
          meta={`${items.length} ${items.length === 1 ? 'item' : 'items'}`}
        />
        <div className="glass-card rounded-2xl divide-y divide-slate-900/[0.06] dark:divide-white/[0.06] overflow-hidden">
          {items.map((qItem, idx) => {
            const media = getMediaById(qItem.mediaId);
            const isAudio = media ? media.type === 'audio' : qItem.mediaType === 'audio';
            const available = isMediaAvailable(media);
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
                  const draggedItem = queue.find((i) => i.id === draggedId);
                  if (!draggedItem || draggedItem.section !== qItem.section) return;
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
                className={`group flex flex-wrap @min-[660px]/main:flex-nowrap items-center gap-2.5 @min-[660px]/main:gap-3 px-3 @min-[660px]/main:px-4 py-3 transition-colors cursor-pointer ${
                  isDragOver
                    ? 'bg-blue-600/[0.12] dark:bg-blue-500/[0.18] ring-1 ring-inset ring-blue-500/60'
                    : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04]'
                } ${isDragged ? 'opacity-45' : ''} ${!available ? 'opacity-75' : ''}`}
              >
                <span
                  aria-hidden="true"
                  className="text-slate-400 group-hover:text-slate-600 dark:group-hover:text-slate-200 cursor-grab active:cursor-grabbing shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <GripVertical className="h-4 w-4" />
                </span>

                <span className="text-xs font-mono tabular-nums text-slate-400 w-6 shrink-0">
                  {String(idx + 1).padStart(2, '0')}
                </span>

                {media ? (
                  <Artwork
                    palette={media.artwork}
                    imageUrl={media.type === 'audio' ? getTrackArtworkUrl(media) : undefined}
                    alt={media.title}
                    aspect={isAudio ? 'square' : 'video'}
                    rounded="md"
                    kind={isAudio ? 'audio' : 'video'}
                    className={isAudio ? 'w-10 shrink-0' : 'w-14 shrink-0'}
                  />
                ) : (
                  <div className="h-10 w-10 rounded-md border border-dashed border-amber-500/40 bg-amber-500/10 flex items-center justify-center text-amber-600 dark:text-amber-400 shrink-0">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                    {media ? media.title : 'Missing library item'}
                  </p>
                  <p
                    className={`text-xs truncate ${
                      available
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-amber-600 dark:text-amber-400/90'
                    }`}
                  >
                    {!media
                      ? 'File not found in library — remove or restore source file'
                      : !available
                      ? getAvailabilityLabel(media.availability)
                      : media.type === 'audio'
                      ? `${media.artist} · ${media.album} · ${media.format}`
                      : `${media.folderLabel} · Video · ${media.resolution}`}
                  </p>
                </div>

                {media && (
                  <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 hidden @min-[760px]/main:inline-block w-14 text-right">
                    {formatDuration(media.durationSec)}
                  </span>
                )}

                <div
                  className="flex items-center justify-end gap-1 shrink-0 w-full @min-[660px]/main:w-auto pt-1.5 @min-[660px]/main:pt-0 border-t border-slate-900/[0.05] dark:border-white/[0.05] @min-[660px]/main:border-t-0 @min-[660px]/main:ml-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setQueueItemSection(
                        qItem.id,
                        section === 'up-next' ? 'play-later' : 'up-next'
                      )
                    }
                    className="h-7 px-2 rounded-md text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] whitespace-nowrap cursor-pointer"
                  >
                    {section === 'up-next' ? 'Move to Later' : 'Play Next'}
                  </button>

                  {media && (
                    <AddToPlaylistButton
                      item={media}
                      tone="auto"
                      size="sm"
                      placement="bottom-right"
                    />
                  )}

                  <Tooltip label="Move up">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => moveQueueItem(qItem.id, 'up')}
                      aria-label="Move item up in queue"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>

                  <Tooltip label="Move down">
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => moveQueueItem(qItem.id, 'down')}
                      aria-label="Move item down in queue"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>

                  <Tooltip label="Remove">
                    <button
                      type="button"
                      onClick={() => removeFromQueue(qItem.id)}
                      aria-label="Remove item from queue"
                      className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    );
  };

  return (
    <div className="space-y-8 max-w-[1280px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {contextLabel}
          {queue.length > 0
            ? ` · ${playableCount} playable${unavailableCount > 0 ? ` · ${unavailableCount} unavailable` : ''}${totalDurationSec > 0 ? ` · ${formatDurationVerbose(totalDurationSec)}` : ''}`
            : ''}
        </p>

        {(queue.length > 0 || selectedMedia) && (
          <div className="flex items-center gap-2">
            <Button variant="secondary" size="sm" onClick={() => setSaveModalOpen(true)}>
              <Save className="h-3.5 w-3.5" />
              <span>Save as Playlist</span>
            </Button>
            {queue.length > 0 && (
              <Button variant="ghost" size="sm" onClick={clearQueue}>
                <Trash2 className="h-3.5 w-3.5" />
                <span>Clear Queue</span>
              </Button>
            )}
          </div>
        )}
      </div>

      {selectedMedia && (
        <section>
          <SectionHeader title="Now Selected" />
          <div
            className={`glass-card rounded-2xl px-4 py-3.5 flex items-center gap-3 border ${
              isMediaAvailable(selectedMedia)
                ? 'border-blue-500/25 bg-blue-600/[0.06] dark:bg-blue-500/[0.1]'
                : 'border-amber-500/30 bg-amber-500/[0.08]'
            }`}
          >
            <Artwork
              palette={selectedMedia.artwork}
              imageUrl={
                selectedMedia.type === 'audio' ? getTrackArtworkUrl(selectedMedia) : undefined
              }
              alt={selectedMedia.title}
              aspect={selectedMedia.type === 'video' ? 'video' : 'square'}
              rounded="md"
              kind={selectedMedia.type === 'video' ? 'video' : 'audio'}
              className={selectedMedia.type === 'video' ? 'w-16 shrink-0' : 'w-11 shrink-0'}
            />
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                {selectedMedia.title}
              </p>
              <p
                className={`text-xs truncate mt-0.5 ${
                  isMediaAvailable(selectedMedia)
                    ? 'text-slate-600 dark:text-slate-300'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {!isMediaAvailable(selectedMedia)
                  ? getAvailabilityLabel(selectedMedia.availability)
                  : selectedMedia.type === 'audio'
                  ? `${selectedMedia.artist} · ${selectedMedia.album} · ${selectedMedia.format}`
                  : `${selectedMedia.folderLabel} · ${selectedMedia.resolution} · ${selectedMedia.format}`}
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline-block">
              {formatDuration(selectedMedia.durationSec)}
            </span>
            <AddToPlaylistButton
              item={selectedMedia}
              tone="auto"
              size="sm"
              placement="bottom-right"
            />
          </div>
        </section>
      )}

      {queue.length === 0 ? (
        <EmptyState
          icon={<ListOrdered className="h-5 w-5" />}
          title="No upcoming media"
          description="Select a track from an album, artist, or playlist to see remaining items in order, or add songs and videos individually."
          action={
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setRoute('music')}>
                Browse Music
              </Button>
              <Button variant="secondary" size="sm" onClick={() => setRoute('videos')}>
                Browse Videos
              </Button>
            </div>
          }
        />
      ) : (
        <div className="space-y-8">
          {renderSection('Up Next', upNext, 'up-next')}
          {renderSection('Play Later', playLater, 'play-later')}
        </div>
      )}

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
    </div>
  );
}
