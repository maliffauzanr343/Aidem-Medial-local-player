import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  GripVertical,
  LayoutGrid,
  List,
  ListMusic,
  Pencil,
  Plus,
  Shuffle,
  Trash2,
} from 'lucide-react';
import { PlaylistNameModal } from '../components/modals/PlaylistNameModal';
import { Artwork } from '../components/ui/Artwork';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { Modal } from '../components/ui/Modal';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Tooltip } from '../components/ui/Tooltip';
import { useAidem } from '../context/AidemContext';
import type { MediaItem, ViewMode } from '../types/media';
import { formatDuration, formatShortDate } from '../utils/format';
import { getAvailabilityLabel, isMediaAvailable } from '../utils/library';

export function PlaylistsPage() {
  const {
    playlists,
    activePlaylistId,
    setActivePlaylistId,
    createPlaylist,
    renamePlaylist,
    deletePlaylist,
    removeItemFromPlaylist,
    movePlaylistItem,
    reorderPlaylistItems,
    getMediaById,
    getTrackArtworkUrl,
    selectMedia,
    shuffleAndPlay,
  } = useAidem();

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [createOpen, setCreateOpen] = useState(false);
  const [renameTargetId, setRenameTargetId] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);
  const [draggedItemId, setDraggedItemId] = useState<string | null>(null);
  const [dragOverItemId, setDragOverItemId] = useState<string | null>(null);

  const activePlaylist = playlists.find((p) => p.id === activePlaylistId) ?? null;
  const renameTarget = playlists.find((p) => p.id === renameTargetId) ?? null;
  const deleteTarget = playlists.find((p) => p.id === deleteTargetId) ?? null;

  const resetDrag = () => {
    setDraggedItemId(null);
    setDragOverItemId(null);
  };

  if (activePlaylist) {
    const resolvedEntries = activePlaylist.items.map((ref) => ({
      ref,
      media: getMediaById(ref.mediaId),
    }));
    const playableItems = resolvedEntries
      .map((entry) => entry.media)
      .filter((item): item is MediaItem => Boolean(item) && isMediaAvailable(item));
    const unavailableCount = resolvedEntries.length - playableItems.length;

    return (
      <div className="space-y-6 max-w-[1280px] mx-auto">
        <div className="flex flex-col @min-[660px]/main:flex-row @min-[660px]/main:items-center justify-between gap-4 pb-5 border-b border-slate-900/[0.08] dark:border-white/[0.08]">
          <div className="min-w-0">
            <button
              type="button"
              onClick={() => setActivePlaylistId(null)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 mb-2 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>All Playlists</span>
            </button>
            <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100 truncate">
              {activePlaylist.name}
            </h2>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {playableItems.length} playable
              {unavailableCount > 0 ? ` · ${unavailableCount} unavailable` : ''}
              {' · '}Updated {formatShortDate(activePlaylist.updatedAt)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button
              variant="primary"
              size="sm"
              disabled={playableItems.length === 0}
              onClick={() =>
                shuffleAndPlay(playableItems, {
                  kind: 'playlist',
                  playlistId: activePlaylist.id,
                  label: activePlaylist.name,
                })
              }
            >
              <Shuffle className="h-3.5 w-3.5" />
              <span>Shuffle & Play</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setRenameTargetId(activePlaylist.id)}
            >
              <Pencil className="h-3.5 w-3.5" />
              <span>Rename</span>
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setDeleteTargetId(activePlaylist.id)}
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Delete</span>
            </Button>
          </div>
        </div>

        {resolvedEntries.length === 0 ? (
          <EmptyState
            icon={<ListMusic className="h-5 w-5" />}
            title="This playlist is empty"
            description="Add songs or videos using the Add to Playlist button across your Music and Videos libraries."
          />
        ) : (
          <div className="glass-card rounded-2xl divide-y divide-slate-900/[0.06] dark:divide-white/[0.06] overflow-hidden">
            {resolvedEntries.map(({ ref, media }, idx) => {
              const isAudio = media ? media.type === 'audio' : ref.mediaType === 'audio';
              const available = isMediaAvailable(media);
              const isDragged = draggedItemId === ref.id;
              const isDragOver = dragOverItemId === ref.id && draggedItemId !== ref.id;

              return (
                <div
                  key={ref.id}
                  draggable
                  onDragStart={(e) => {
                    setDraggedItemId(ref.id);
                    e.dataTransfer.effectAllowed = 'move';
                    e.dataTransfer.setData('text/plain', ref.id);
                  }}
                  onDragOver={(e) => {
                    if (!draggedItemId || draggedItemId === ref.id) return;
                    e.preventDefault();
                    e.dataTransfer.dropEffect = 'move';
                    if (dragOverItemId !== ref.id) setDragOverItemId(ref.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverItemId === ref.id) setDragOverItemId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    if (draggedItemId) {
                      reorderPlaylistItems(activePlaylist.id, draggedItemId, ref.id);
                    }
                    resetDrag();
                  }}
                  onDragEnd={resetDrag}
                  onClick={() => {
                    if (media) {
                      selectMedia(media, {
                        kind: 'playlist',
                        playlistId: activePlaylist.id,
                        label: activePlaylist.name,
                      });
                    }
                  }}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if ((e.key === 'Enter' || e.key === ' ') && media) {
                      e.preventDefault();
                      selectMedia(media, {
                        kind: 'playlist',
                        playlistId: activePlaylist.id,
                        label: activePlaylist.name,
                      });
                    }
                  }}
                  className={`group flex items-center gap-2.5 @min-[580px]/main:gap-3 px-3 @min-[580px]/main:px-4 py-3 transition-colors cursor-pointer ${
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
                      {media ? media.title : 'Missing media reference'}
                    </p>
                    <p
                      className={`text-xs truncate ${
                        available
                          ? 'text-slate-500 dark:text-slate-400'
                          : 'text-amber-600 dark:text-amber-400/90'
                      }`}
                    >
                      {!media
                        ? 'File not found in library — kept for recovery'
                        : !available
                        ? getAvailabilityLabel(media.availability)
                        : media.type === 'audio'
                        ? `${media.artist} · ${media.album}`
                        : `${media.folderLabel} · ${media.resolution}`}
                    </p>
                  </div>

                  {media && (
                    <span className="hidden @min-[560px]/main:inline-block text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0 mr-2">
                      {formatDuration(media.durationSec)}
                    </span>
                  )}

                  <div
                    className="flex items-center gap-1 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Tooltip label="Move up">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => movePlaylistItem(activePlaylist.id, ref.id, 'up')}
                        aria-label="Move item up"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowUp className="h-3.5 w-3.5" />
                      </button>
                    </Tooltip>
                    <Tooltip label="Move down">
                      <button
                        type="button"
                        disabled={idx === activePlaylist.items.length - 1}
                        onClick={() => movePlaylistItem(activePlaylist.id, ref.id, 'down')}
                        aria-label="Move item down"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 disabled:opacity-30 cursor-pointer"
                      >
                        <ArrowDown className="h-3.5 w-3.5" />
                      </button>
                    </Tooltip>
                    <Tooltip label="Remove from playlist">
                      <button
                        type="button"
                        onClick={() => removeItemFromPlaylist(activePlaylist.id, ref.id)}
                        aria-label="Remove item from playlist"
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <PlaylistNameModal
          open={Boolean(renameTarget)}
          mode="rename"
          initialName={renameTarget?.name ?? ''}
          onClose={() => setRenameTargetId(null)}
          onSubmit={(name) => renameTarget && renamePlaylist(renameTarget.id, name)}
        />

        <Modal
          open={Boolean(deleteTarget)}
          title="Delete Playlist"
          description={`Remove "${deleteTarget?.name ?? ''}" from your playlists? Original media files will not be touched.`}
          onClose={() => setDeleteTargetId(null)}
        >
          <div className="flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteTargetId(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (deleteTarget) deletePlaylist(deleteTarget.id);
                setDeleteTargetId(null);
              }}
            >
              Delete
            </Button>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-[1280px] mx-auto">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}
        </p>

        <div className="flex items-center gap-3">
          <SegmentedControl<ViewMode>
            ariaLabel="Playlist layout"
            value={viewMode}
            onChange={setViewMode}
            options={[
              { value: 'grid', label: 'Grid', icon: <LayoutGrid className="h-3.5 w-3.5" /> },
              { value: 'list', label: 'List', icon: <List className="h-3.5 w-3.5" /> },
            ]}
          />
          <Button variant="primary" size="sm" className="h-9" onClick={() => setCreateOpen(true)}>
            <Plus className="h-4 w-4" />
            <span>Create Playlist</span>
          </Button>
        </div>
      </div>

      {playlists.length === 0 ? (
        <EmptyState
          icon={<ListMusic className="h-5 w-5" />}
          title="No playlists yet"
          description="Create an empty playlist to start organizing local music and videos."
          action={
            <Button variant="primary" size="sm" onClick={() => setCreateOpen(true)}>
              <Plus className="h-4 w-4" />
              <span>Create Playlist</span>
            </Button>
          }
        />
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-2 @min-[680px]/main:grid-cols-3 @min-[940px]/main:grid-cols-4 gap-3.5 @min-[680px]/main:gap-4 @min-[940px]/main:gap-5">
          {playlists.map((pl) => {
            const firstItem = pl.items[0] ? getMediaById(pl.items[0].mediaId) : undefined;
            const playableCount = pl.items.filter((ref) =>
              isMediaAvailable(getMediaById(ref.mediaId))
            ).length;
            const missingCount = pl.items.length - playableCount;

            return (
              <div
                key={pl.id}
                onClick={() => setActivePlaylistId(pl.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActivePlaylistId(pl.id);
                  }
                }}
                className="group glass-card rounded-xl p-3.5 flex flex-col text-left hover:bg-white/85 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
              >
                {firstItem ? (
                  <Artwork
                    palette={firstItem.artwork}
                    imageUrl={firstItem.type === 'audio' ? getTrackArtworkUrl(firstItem) : undefined}
                    alt={pl.name}
                    rounded="lg"
                    kind={firstItem.type === 'video' ? 'video' : 'audio'}
                  />
                ) : (
                  <div className="aspect-square rounded-lg border border-dashed border-slate-900/12 dark:border-white/10 bg-slate-900/[0.03] dark:bg-white/[0.03] flex items-center justify-center text-slate-400">
                    <ListMusic className="h-7 w-7" strokeWidth={1.5} />
                  </div>
                )}

                <div className="mt-3 flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {pl.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {playableCount} playable
                      {missingCount > 0 ? ` · ${missingCount} missing` : ''}
                    </p>
                  </div>
                  <div
                    className="flex items-center gap-0.5 opacity-80 group-hover:opacity-100 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <Tooltip label="Rename">
                      <button
                        type="button"
                        onClick={() => setRenameTargetId(pl.id)}
                        aria-label={`Rename ${pl.name}`}
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    </Tooltip>
                    <Tooltip label="Delete">
                      <button
                        type="button"
                        onClick={() => setDeleteTargetId(pl.id)}
                        aria-label={`Delete ${pl.name}`}
                        className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </Tooltip>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="glass-card rounded-2xl divide-y divide-slate-900/[0.06] dark:divide-white/[0.06]">
          {playlists.map((pl) => {
            const firstItem = pl.items[0] ? getMediaById(pl.items[0].mediaId) : undefined;
            const playableCount = pl.items.filter((ref) =>
              isMediaAvailable(getMediaById(ref.mediaId))
            ).length;
            const missingCount = pl.items.length - playableCount;

            return (
              <div
                key={pl.id}
                onClick={() => setActivePlaylistId(pl.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActivePlaylistId(pl.id);
                  }
                }}
                className="flex items-center gap-4 px-4 py-3 hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] transition-colors cursor-pointer"
              >
                {firstItem ? (
                  <Artwork
                    palette={firstItem.artwork}
                    imageUrl={firstItem.type === 'audio' ? getTrackArtworkUrl(firstItem) : undefined}
                    alt={pl.name}
                    rounded="md"
                    className="w-11 shrink-0"
                  />
                ) : (
                  <div className="h-11 w-11 rounded-md border border-dashed border-slate-900/12 dark:border-white/10 bg-slate-900/[0.03] dark:bg-white/[0.03] flex items-center justify-center text-slate-400 shrink-0">
                    <ListMusic className="h-4 w-4" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {pl.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {playableCount} playable
                    {missingCount > 0 ? ` · ${missingCount} missing` : ''} · Updated{' '}
                    {formatShortDate(pl.updatedAt)}
                  </p>
                </div>
                <div
                  className="flex items-center gap-1 shrink-0"
                  onClick={(e) => e.stopPropagation()}
                >
                  <Tooltip label="Rename">
                    <button
                      type="button"
                      onClick={() => setRenameTargetId(pl.id)}
                      aria-label={`Rename ${pl.name}`}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                  <Tooltip label="Delete">
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(pl.id)}
                      aria-label={`Delete ${pl.name}`}
                      className="inline-flex items-center justify-center h-8 w-8 rounded-md text-slate-400 hover:text-rose-500 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </Tooltip>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <PlaylistNameModal
        open={createOpen}
        mode="create"
        onClose={() => setCreateOpen(false)}
        onSubmit={(name) => createPlaylist(name)}
      />

      <PlaylistNameModal
        open={Boolean(renameTarget)}
        mode="rename"
        initialName={renameTarget?.name ?? ''}
        onClose={() => setRenameTargetId(null)}
        onSubmit={(name) => renameTarget && renamePlaylist(renameTarget.id, name)}
      />

      <Modal
        open={Boolean(deleteTarget)}
        title="Delete Playlist"
        description={`Remove "${deleteTarget?.name ?? ''}" from your playlists? Original media files remain untouched on disk.`}
        onClose={() => setDeleteTargetId(null)}
      >
        <div className="flex items-center justify-end gap-2">
          <Button variant="secondary" onClick={() => setDeleteTargetId(null)}>
            Cancel
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              if (deleteTarget) deletePlaylist(deleteTarget.id);
              setDeleteTargetId(null);
            }}
          >
            Delete
          </Button>
        </div>
      </Modal>
    </div>
  );
}
