import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ChevronRight,
  Film,
  Folder,
  ListEnd,
  RefreshCw,
  Subtitles,
} from 'lucide-react';
import { AddToPlaylistButton } from '../components/player/AddToPlaylistButton';
import { Artwork } from '../components/ui/Artwork';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { SectionHeader } from '../components/ui/SectionHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Tooltip } from '../components/ui/Tooltip';
import { useAidem } from '../context/AidemContext';
import type { SortDirection, VideoSortField } from '../types/media';
import {
  compareDateTimestamps,
  formatDuration,
  formatFileSize,
  formatRelativeDate,
} from '../utils/format';
import {
  buildFolderBreadcrumbs,
  getAvailabilityLabel,
  isMediaAvailable,
} from '../utils/library';

type VideoFilter = 'all' | 'in-progress' | 'subtitled';

export function VideosPage() {
  const {
    videos,
    videoFolders,
    libraryLoading,
    libraryError,
    refreshLibrary,
    settings,
    selectMedia,
    selectedMedia,
    addToQueue,
    pendingFolderId,
    setPendingFolderId,
  } = useAidem();

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<VideoSortField>('title');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [filterMode, setFilterMode] = useState<VideoFilter>('all');

  useEffect(() => {
    if (pendingFolderId !== null) {
      setCurrentFolderId(pendingFolderId);
      setPendingFolderId(null);
      setFilterMode('all');
    }
  }, [pendingFolderId, setPendingFolderId]);

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumbs(videoFolders, currentFolderId),
    [videoFolders, currentFolderId]
  );

  const activeFolder = breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1] : null;

  const visibleFolders = useMemo(
    () => videoFolders.filter((f) => f.parentId === currentFolderId),
    [videoFolders, currentFolderId]
  );

  const visibleVideos = useMemo(() => {
    let list = videos.filter((v) => v.folderId === currentFolderId);

    if (filterMode === 'in-progress') {
      list = list.filter((v) => v.resumePositionSec > 0);
    } else if (filterMode === 'subtitled') {
      list = list.filter((v) => v.hasSubtitles);
    }

    list = [...list].sort((a, b) => {
      let cmp = 0;
      if (sortField === 'title') {
        cmp = a.title.localeCompare(b.title);
      } else if (sortField === 'duration') {
        cmp = a.durationSec - b.durationSec;
      } else {
        cmp = compareDateTimestamps(a.dateAdded, b.dateAdded);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });

    return list;
  }, [videos, currentFolderId, filterMode, sortField, sortDir]);

  const currentPathLabel = activeFolder
    ? activeFolder.path
    : settings.library.videoDirectory;

  const toggleSortDir = () => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));

  return (
    <div className="space-y-8 max-w-[1280px] mx-auto">
      {/* Multi-level Breadcrumb + Filter + Sort Toolbar */}
      <div className="flex flex-col @min-[860px]/main:flex-row @min-[860px]/main:items-center justify-between gap-3.5 @min-[860px]/main:gap-4">
        <div className="min-w-0">
          <nav aria-label="Folder breadcrumbs" className="flex items-center flex-wrap gap-1.5 text-sm font-medium">
            <button
              type="button"
              onClick={() => setCurrentFolderId(null)}
              className={`cursor-pointer transition-colors ${
                !activeFolder
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
              }`}
            >
              Videos
            </button>
            {breadcrumbs.map((folder, index) => {
              const isLast = index === breadcrumbs.length - 1;
              return (
                <React.Fragment key={folder.id}>
                  <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  {isLast ? (
                    <span className="text-slate-900 dark:text-slate-100 truncate">
                      {folder.name}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(folder.id)}
                      className="text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 truncate cursor-pointer transition-colors"
                    >
                      {folder.name}
                    </button>
                  )}
                </React.Fragment>
              );
            })}
          </nav>
          <p className="mt-1 text-xs font-mono text-slate-500 dark:text-slate-400 truncate">
            {currentPathLabel}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <SegmentedControl<VideoFilter>
            ariaLabel="Filter videos"
            value={filterMode}
            onChange={setFilterMode}
            options={[
              { value: 'all', label: 'All' },
              { value: 'in-progress', label: 'In Progress' },
              { value: 'subtitled', label: 'Subtitled' },
            ]}
          />

          <select
            aria-label="Sort videos by"
            value={sortField}
            onChange={(e) => setSortField(e.target.value as VideoSortField)}
            className="h-9 px-3 rounded-lg text-xs font-medium bg-white/65 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 border border-slate-900/10 dark:border-white/[0.09] focus:outline-none focus:ring-2 focus:ring-blue-500/45 cursor-pointer"
          >
            <option value="title" className="dark:bg-[#14171e]">Sort: Name</option>
            <option value="duration" className="dark:bg-[#14171e]">Sort: Duration</option>
            <option value="dateAdded" className="dark:bg-[#14171e]">Sort: Date Added</option>
          </select>

          <Tooltip label={sortDir === 'asc' ? 'Ascending' : 'Descending'}>
            <Button variant="secondary" size="icon" onClick={toggleSortDir} aria-label="Toggle sort order">
              {sortDir === 'asc' ? (
                <ArrowUp className="h-3.5 w-3.5" />
              ) : (
                <ArrowDown className="h-3.5 w-3.5" />
              )}
            </Button>
          </Tooltip>
        </div>
      </div>

      {libraryError && (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose-500" />}
          title="Could not load video library"
          description={libraryError}
          action={
            <Button variant="secondary" size="sm" onClick={() => void refreshLibrary()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          }
        />
      )}

      {!libraryError && libraryLoading && videos.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading video library…
        </div>
      ) : !libraryError ? (
        <>
          {visibleFolders.length > 0 && (
            <section>
              <SectionHeader
                title="Folders"
                meta={`${visibleFolders.length} ${visibleFolders.length === 1 ? 'subfolder' : 'subfolders'}`}
              />
              <div className="grid grid-cols-1 @min-[580px]/main:grid-cols-2 @min-[920px]/main:grid-cols-3 gap-3.5 @min-[920px]/main:gap-4">
                {visibleFolders.map((folder) => {
                  const count = videos.filter((v) => v.folderId === folder.id).length;
                  return (
                    <button
                      key={folder.id}
                      type="button"
                      onClick={() => setCurrentFolderId(folder.id)}
                      className="glass-card rounded-xl p-4 flex items-center gap-4 text-left hover:bg-white/85 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                    >
                      <div className="flex items-center justify-center h-12 w-12 rounded-xl bg-slate-900/[0.05] dark:bg-white/[0.06] text-slate-600 dark:text-slate-300 shrink-0">
                        <Folder className="h-5 w-5" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                          {folder.name}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          {count} {count === 1 ? 'video' : 'videos'} · Updated{' '}
                          {formatRelativeDate(folder.dateModified)}
                        </p>
                      </div>
                      <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <SectionHeader
              title={activeFolder ? activeFolder.name : 'Root Directory Videos'}
              meta={`${visibleVideos.length} ${visibleVideos.length === 1 ? 'file' : 'files'}`}
            />

            {visibleVideos.length === 0 ? (
              <EmptyState
                icon={<Film className="h-5 w-5" />}
                title={
                  filterMode === 'all'
                    ? 'No videos in this folder'
                    : 'No videos match this filter'
                }
                description={
                  filterMode === 'all'
                    ? 'Return to the root video directory to browse available local files.'
                    : 'Clear the current filter to see every video in this folder.'
                }
                action={
                  filterMode !== 'all' ? (
                    <Button variant="secondary" size="sm" onClick={() => setFilterMode('all')}>
                      Show all videos
                    </Button>
                  ) : activeFolder ? (
                    <Button variant="secondary" size="sm" onClick={() => setCurrentFolderId(null)}>
                      Show Root Directory
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="grid grid-cols-1 @min-[560px]/main:grid-cols-2 @min-[920px]/main:grid-cols-3 gap-4 @min-[920px]/main:gap-5">
                {visibleVideos.map((video) => {
                  const isSelected = selectedMedia?.id === video.id;
                  const available = isMediaAvailable(video);
                  const progressPct =
                    video.resumePositionSec > 0
                      ? Math.min(100, Math.round((video.resumePositionSec / video.durationSec) * 100))
                      : 0;

                  return (
                    <div
                      key={video.id}
                      onClick={() => selectMedia(video)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectMedia(video);
                        }
                      }}
                      className={`glass-card rounded-xl p-3 text-left transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 ${
                        isSelected
                          ? 'ring-1 ring-blue-500/50 bg-blue-600/[0.05] dark:bg-blue-500/[0.08]'
                          : 'hover:bg-white/85 dark:hover:bg-white/[0.06]'
                      } ${!available ? 'opacity-65' : ''}`}
                    >
                      <Artwork palette={video.artwork} aspect="video" rounded="lg" kind="video">
                        <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[11px] font-mono tabular-nums text-white bg-black/70">
                          {formatDuration(video.durationSec)}
                        </span>
                        {progressPct > 0 && (
                          <div className="absolute bottom-0 inset-x-0 h-1 bg-black/35">
                            <div
                              className="h-full bg-blue-400"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        )}
                      </Artwork>

                      <div className="mt-3 flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {video.title}
                          </p>
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
                            {video.resolution} · {video.codec} · {video.format} ·{' '}
                            {formatFileSize(video.fileSizeBytes)}
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-400 dark:text-slate-500 flex-wrap">
                            <span>
                              {video.lastPlayed
                                ? `Watched ${formatRelativeDate(video.lastPlayed)}`
                                : `Added ${formatRelativeDate(video.dateAdded)}`}
                            </span>
                            {video.hasSubtitles && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Subtitles className="h-3 w-3" />
                                  CC
                                </span>
                              </>
                            )}
                            {!available && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-amber-600 dark:text-amber-400/90">
                                  {getAvailabilityLabel(video.availability)}
                                </span>
                              </>
                            )}
                          </p>
                        </div>

                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="flex items-center gap-0.5 shrink-0"
                        >
                          <Tooltip label={available ? 'Add to queue' : getAvailabilityLabel(video.availability)}>
                            <button
                              type="button"
                              disabled={!available}
                              onClick={() => addToQueue(video)}
                              aria-label={`Add ${video.title} to queue`}
                              className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 hover:bg-slate-900/[0.06] dark:hover:bg-white/[0.08] disabled:opacity-35 cursor-pointer"
                            >
                              <ListEnd className="h-3.5 w-3.5" />
                            </button>
                          </Tooltip>
                          <AddToPlaylistButton
                            item={video}
                            tone="auto"
                            size="sm"
                            placement="bottom-right"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : null}
    </div>
  );
}
