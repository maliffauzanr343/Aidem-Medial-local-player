import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Disc3,
  Heart,
  ImagePlus,
  ListEnd,
  Music2,
  Play,
  RefreshCw,
  Shuffle,
  UserRound,
} from 'lucide-react';
import { AlbumArtworkModal } from '../components/modals/AlbumArtworkModal';
import { AddToPlaylistButton } from '../components/player/AddToPlaylistButton';
import { Artwork } from '../components/ui/Artwork';
import { Button } from '../components/ui/Button';
import { EmptyState } from '../components/ui/EmptyState';
import { SectionHeader } from '../components/ui/SectionHeader';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { Tooltip } from '../components/ui/Tooltip';
import { useAidem } from '../context/AidemContext';
import type {
  AudioTrack,
  MusicTab,
  PlaybackContextSource,
  SongSortField,
  SortDirection,
} from '../types/media';
import {
  compareDateTimestamps,
  formatDuration,
  formatDurationVerbose,
} from '../utils/format';
import {
  buildAlbumId,
  getAvailabilityLabel,
  groupByAlphabet,
  isMediaAvailable,
  normalizeAlbumArtist,
} from '../utils/library';

interface SongTableProps {
  songs: AudioTrack[];
  selectedId: string | null;
  contextForTrack: (track: AudioTrack) => PlaybackContextSource;
  getArtworkUrl: (track: AudioTrack) => string | undefined;
  showTrackNumber?: boolean;
  showArtist?: boolean;
  showAlbum?: boolean;
  alphabetGroupBy?: (track: AudioTrack) => string;
  onSelect: (track: AudioTrack, context: PlaybackContextSource) => void;
  onToggleFavorite: (trackId: string) => void;
  onAddToQueue: (track: AudioTrack) => void;
  onOpenArtist?: (artistName: string) => void;
  onOpenAlbum?: (albumId: string, albumTitle: string, artistName: string) => void;
}

function SongTable({
  songs,
  selectedId,
  contextForTrack,
  getArtworkUrl,
  showTrackNumber = false,
  showArtist = true,
  showAlbum = true,
  alphabetGroupBy,
  onSelect,
  onToggleFavorite,
  onAddToQueue,
  onOpenArtist,
  onOpenAlbum,
}: SongTableProps) {
  const columnCount = 5 + (showArtist ? 1 : 0) + (showAlbum ? 1 : 0);

  const grouped = useMemo(() => {
    if (!alphabetGroupBy) {
      return [{ key: null as string | null, items: songs }];
    }
    return groupByAlphabet(songs, alphabetGroupBy).map((g) => ({
      key: g.key as string | null,
      items: g.items,
    }));
  }, [songs, alphabetGroupBy]);

  let runningIndex = 0;

  return (
    <div className="overflow-x-auto aidem-scroll rounded-2xl glass-card">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-slate-900/[0.07] dark:border-white/[0.07] text-xs font-medium text-slate-500 dark:text-slate-400">
            <th className="py-3 pl-3 @min-[680px]/main:pl-4 pr-1 @min-[680px]/main:pr-2 w-11">#</th>
            <th className="py-3 px-2.5 @min-[680px]/main:px-3">Title</th>
            {showArtist && (
              <th className="py-3 px-3 hidden @min-[640px]/main:table-cell">Artist</th>
            )}
            {showAlbum && (
              <th className="py-3 px-3 hidden @min-[960px]/main:table-cell">Album</th>
            )}
            <th className="py-3 px-3 hidden @min-[820px]/main:table-cell">Format</th>
            <th className="py-3 px-2.5 @min-[680px]/main:px-3 text-right w-16 @min-[680px]/main:w-20 whitespace-nowrap">
              Duration
            </th>
            <th className="py-3 pl-1.5 pr-3 @min-[680px]/main:pr-4 text-right w-[96px] @min-[680px]/main:w-28 whitespace-nowrap">
              Actions
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-900/[0.05] dark:divide-white/[0.05] text-sm">
          {grouped.map((group, groupIdx) => (
            <React.Fragment key={group.key ? `grp-${group.key}-${groupIdx}` : 'grp-flat'}>
              {group.key && (
                <tr className="bg-slate-900/[0.025] dark:bg-white/[0.025]">
                  <td
                    colSpan={columnCount}
                    className="py-1.5 px-4 text-xs font-semibold tracking-wider text-slate-500 dark:text-slate-400"
                  >
                    {group.key}
                  </td>
                </tr>
              )}

              {group.items.map((track) => {
                runningIndex += 1;
                const position = showTrackNumber ? track.trackNumber : runningIndex;
                const isSelected = selectedId === track.id;
                const available = isMediaAvailable(track);
                const context = contextForTrack(track);
                const albumArtist = normalizeAlbumArtist(track);
                const albumId = buildAlbumId(track.album, albumArtist);

                return (
                  <tr
                    key={track.id}
                    onClick={() => onSelect(track, context)}
                    className={`group transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-blue-600/[0.08] dark:bg-blue-500/[0.11]'
                        : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04]'
                    } ${!available ? 'opacity-65' : ''}`}
                  >
                    {/* Position number replaced by Play icon on row hover / focus */}
                    <td className="py-2.5 pl-2.5 @min-[680px]/main:pl-3 pr-1 w-11">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(track, context);
                        }}
                        aria-label={
                          available
                            ? `Play ${track.title}`
                            : `${track.title} (${getAvailabilityLabel(track.availability)})`
                        }
                        className="relative inline-flex items-center justify-center h-7 w-7 rounded-md text-xs font-mono tabular-nums text-slate-400 dark:text-slate-500 hover:text-blue-600 dark:hover:text-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60 cursor-pointer"
                      >
                        <span className="transition-opacity group-hover:opacity-0 group-focus-within:opacity-0">
                          {String(position).padStart(2, '0')}
                        </span>
                        <Play className="h-3.5 w-3.5 fill-current absolute opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity text-blue-600 dark:text-blue-400" />
                      </button>
                    </td>

                    <td className="py-2.5 px-2.5 @min-[680px]/main:px-3 max-w-0 w-full @min-[640px]/main:w-auto @min-[640px]/main:max-w-[320px]">
                      <div className="flex items-center gap-2.5 @min-[680px]/main:gap-3 min-w-0">
                        {!showTrackNumber && (
                          <Artwork
                            palette={track.artwork}
                            imageUrl={getArtworkUrl(track)}
                            alt={track.album}
                            rounded="md"
                            className="w-9 shrink-0"
                          />
                        )}
                        <div className="min-w-0 flex-1">
                          <p
                            className={`font-medium truncate ${
                              isSelected
                                ? 'text-blue-700 dark:text-blue-300'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {track.title}
                          </p>
                          {(showArtist || !available) && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {showArtist && (
                                <span className="@min-[640px]/main:hidden">{track.artist}</span>
                              )}
                              {!available && (
                                <>
                                  {showArtist && (
                                    <span className="mx-1.5 @min-[640px]/main:hidden" aria-hidden="true">·</span>
                                  )}
                                  <span className="text-amber-600 dark:text-amber-400/90">
                                    {getAvailabilityLabel(track.availability)}
                                  </span>
                                </>
                              )}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>

                    {showArtist && (
                      <td
                        className="py-2.5 px-3 text-slate-600 dark:text-slate-300 hidden @min-[640px]/main:table-cell truncate max-w-[160px] @min-[1100px]/main:max-w-[220px]"
                        onClick={(e) => {
                          if (onOpenArtist) {
                            e.stopPropagation();
                            onOpenArtist(track.artist);
                          }
                        }}
                      >
                        {onOpenArtist ? (
                          <button
                            type="button"
                            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-2 truncate max-w-full cursor-pointer text-left"
                          >
                            {track.artist}
                          </button>
                        ) : (
                          track.artist
                        )}
                      </td>
                    )}

                    {showAlbum && (
                      <td
                        className="py-2.5 px-3 text-slate-500 dark:text-slate-400 hidden @min-[960px]/main:table-cell truncate max-w-[160px] @min-[1100px]/main:max-w-[220px]"
                        onClick={(e) => {
                          if (onOpenAlbum) {
                            e.stopPropagation();
                            onOpenAlbum(albumId, track.album, albumArtist);
                          }
                        }}
                      >
                        {onOpenAlbum ? (
                          <button
                            type="button"
                            className="hover:text-slate-900 dark:hover:text-white hover:underline underline-offset-2 truncate max-w-full cursor-pointer text-left"
                          >
                            {track.album}
                          </button>
                        ) : (
                          track.album
                        )}
                      </td>
                    )}

                    <td className="py-2.5 px-3 text-xs font-mono text-slate-500 dark:text-slate-400 hidden @min-[820px]/main:table-cell whitespace-nowrap">
                      {track.format} · {track.bitrateKbps} kbps
                    </td>

                    <td className="py-2.5 px-2.5 @min-[680px]/main:px-3 text-right text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatDuration(track.durationSec)}
                    </td>

                    <td
                      className="py-2.5 pl-2 pr-4 text-right"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="inline-flex items-center justify-end gap-0.5">
                        <Tooltip label={track.isFavorite ? 'Remove favorite' : 'Favorite'}>
                          <button
                            type="button"
                            onClick={() => onToggleFavorite(track.id)}
                            aria-label={track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                            className={`inline-flex items-center justify-center h-7 w-7 rounded-md transition-colors cursor-pointer ${
                              track.isFavorite
                                ? 'text-rose-500'
                                : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07]'
                            }`}
                          >
                            <Heart className={`h-3.5 w-3.5 ${track.isFavorite ? 'fill-current' : ''}`} />
                          </button>
                        </Tooltip>

                        <Tooltip label={available ? 'Add to queue' : getAvailabilityLabel(track.availability)}>
                          <button
                            type="button"
                            disabled={!available}
                            onClick={() => onAddToQueue(track)}
                            aria-label={`Add ${track.title} to queue`}
                            className="inline-flex items-center justify-center h-7 w-7 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.07] disabled:opacity-35 transition-colors cursor-pointer"
                          >
                            <ListEnd className="h-3.5 w-3.5" />
                          </button>
                        </Tooltip>

                        <AddToPlaylistButton
                          item={track}
                          tone="auto"
                          size="sm"
                          placement="bottom-right"
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </React.Fragment>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function MusicPage() {
  const {
    tracks,
    albums,
    artists,
    libraryLoading,
    libraryError,
    refreshLibrary,
    selectMedia,
    shuffleAndPlay,
    selectedMedia,
    toggleFavorite,
    addToQueue,
    getAlbumArtworkUrl,
    getTrackArtworkUrl,
    pendingMusicFilter,
    setPendingMusicFilter,
  } = useAidem();

  const [tab, setTab] = useState<MusicTab>('songs');
  const [sortField, setSortField] = useState<SongSortField>('title');
  const [sortDir, setSortDir] = useState<SortDirection>('asc');
  const [favoritesOnly, setFavoritesOnly] = useState(false);

  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [selectedArtistName, setSelectedArtistName] = useState<string | null>(null);
  const [artworkModalOpen, setArtworkModalOpen] = useState(false);

  useEffect(() => {
    if (!pendingMusicFilter) return;
    if (pendingMusicFilter.albumId) {
      setTab('albums');
      setSelectedAlbumId(pendingMusicFilter.albumId);
      setSelectedArtistName(null);
    } else if (pendingMusicFilter.album) {
      const targetId = pendingMusicFilter.artist
        ? buildAlbumId(pendingMusicFilter.album, pendingMusicFilter.artist)
        : albums.find((a) => a.title === pendingMusicFilter.album)?.id ?? null;
      setTab('albums');
      setSelectedAlbumId(targetId);
      setSelectedArtistName(null);
    } else if (pendingMusicFilter.artist) {
      setTab('artists');
      setSelectedArtistName(pendingMusicFilter.artist);
      setSelectedAlbumId(null);
    } else {
      setTab(pendingMusicFilter.tab);
      setSelectedAlbumId(null);
      setSelectedArtistName(null);
    }
    setFavoritesOnly(false);
    setPendingMusicFilter(null);
  }, [pendingMusicFilter, setPendingMusicFilter, albums]);

  const sortedSongs = useMemo(() => {
    let list = [...tracks];
    if (favoritesOnly) {
      list = list.filter((t) => t.isFavorite);
    }
    list.sort((a, b) => {
      let cmp = 0;
      if (sortField === 'duration') {
        cmp = a.durationSec - b.durationSec;
      } else if (sortField === 'dateAdded') {
        cmp = compareDateTimestamps(a.dateAdded, b.dateAdded);
      } else {
        cmp = a[sortField].localeCompare(b[sortField]);
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [tracks, favoritesOnly, sortField, sortDir]);

  const alphabetGroupBy = useMemo(() => {
    if (sortField === 'title') return (t: AudioTrack) => t.title;
    if (sortField === 'artist') return (t: AudioTrack) => t.artist;
    if (sortField === 'album') return (t: AudioTrack) => t.album;
    return undefined;
  }, [sortField]);

  const activeAlbum = useMemo(
    () => (selectedAlbumId ? albums.find((alb) => alb.id === selectedAlbumId) ?? null : null),
    [albums, selectedAlbumId]
  );

  const activeAlbumTracks = useMemo(() => {
    if (!activeAlbum) return [];
    return tracks
      .filter((t) => buildAlbumId(t.album, normalizeAlbumArtist(t)) === activeAlbum.id)
      .sort((a, b) => a.trackNumber - b.trackNumber);
  }, [tracks, activeAlbum]);

  const activeArtist = useMemo(
    () =>
      selectedArtistName ? artists.find((art) => art.name === selectedArtistName) ?? null : null,
    [artists, selectedArtistName]
  );

  const activeArtistAlbums = useMemo(() => {
    if (!activeArtist) return [];
    const artistTrackAlbumIds = new Set(
      tracks
        .filter((t) => t.artist === activeArtist.name)
        .map((t) => buildAlbumId(t.album, normalizeAlbumArtist(t)))
    );
    return albums
      .filter((alb) => artistTrackAlbumIds.has(alb.id))
      .sort((a, b) => b.year - a.year || a.title.localeCompare(b.title));
  }, [albums, tracks, activeArtist]);

  const activeArtistTracks = useMemo(() => {
    if (!activeArtist) return [];
    return tracks
      .filter((t) => t.artist === activeArtist.name)
      .sort((a, b) => a.album.localeCompare(b.album) || a.trackNumber - b.trackNumber);
  }, [tracks, activeArtist]);

  const toggleSortDir = () => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));

  const clearDetailViews = () => {
    setSelectedAlbumId(null);
    setSelectedArtistName(null);
  };

  const openAlbumDetail = (albumId: string) => {
    setTab('albums');
    setSelectedAlbumId(albumId);
    setSelectedArtistName(null);
  };

  const openArtistDetail = (artistName: string) => {
    setTab('artists');
    setSelectedArtistName(artistName);
    setSelectedAlbumId(null);
  };

  const handleGlobalShuffle = () => {
    if (tab === 'albums' && activeAlbum) {
      shuffleAndPlay(activeAlbumTracks, {
        kind: 'album',
        albumId: activeAlbum.id,
        artist: activeAlbum.artist,
        label: activeAlbum.title,
      });
    } else if (tab === 'artists' && activeArtist) {
      shuffleAndPlay(activeArtistTracks, {
        kind: 'artist',
        label: activeArtist.name,
      });
    } else {
      shuffleAndPlay(sortedSongs, {
        kind: 'library',
        label: favoritesOnly ? 'Favorite Songs' : 'Music Library',
      });
    }
  };

  return (
    <div className="space-y-6 max-w-[1280px] mx-auto">
      {/* Toolbar */}
      <div className="flex flex-col @min-[860px]/main:flex-row @min-[860px]/main:items-center justify-between gap-3.5 @min-[860px]/main:gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl<MusicTab>
            ariaLabel="Music library view"
            value={tab}
            onChange={(next) => {
              setTab(next);
              clearDetailViews();
            }}
            options={[
              { value: 'songs', label: 'Songs' },
              { value: 'albums', label: 'Albums' },
              { value: 'artists', label: 'Artists' },
            ]}
          />

          <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {tab === 'songs'
              ? `${sortedSongs.length} ${sortedSongs.length === 1 ? 'track' : 'tracks'}`
              : tab === 'albums'
              ? activeAlbum
                ? `${activeAlbumTracks.length} ${activeAlbumTracks.length === 1 ? 'track' : 'tracks'}`
                : `${albums.length} ${albums.length === 1 ? 'album' : 'albums'}`
              : activeArtist
              ? `${activeArtist.albumCount} ${activeArtist.albumCount === 1 ? 'album' : 'albums'} · ${activeArtist.trackCount} ${activeArtist.trackCount === 1 ? 'track' : 'tracks'}`
              : `${artists.length} ${artists.length === 1 ? 'artist' : 'artists'}`}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {tab === 'songs' && (
            <>
              <select
                aria-label="Sort songs by"
                value={sortField}
                onChange={(e) => setSortField(e.target.value as SongSortField)}
                className="h-9 px-3 rounded-lg text-xs font-medium bg-white/65 dark:bg-white/[0.05] text-slate-800 dark:text-slate-200 border border-slate-900/10 dark:border-white/[0.09] focus:outline-none focus:ring-2 focus:ring-blue-500/45 cursor-pointer"
              >
                <option value="title" className="dark:bg-[#14171e]">Sort: Title</option>
                <option value="artist" className="dark:bg-[#14171e]">Sort: Artist</option>
                <option value="album" className="dark:bg-[#14171e]">Sort: Album</option>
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

              <Button
                variant={favoritesOnly ? 'primary' : 'secondary'}
                size="sm"
                className="h-9"
                onClick={() => setFavoritesOnly((prev) => !prev)}
              >
                <Heart className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
                <span>Favorites</span>
              </Button>
            </>
          )}

          <Button
            variant="secondary"
            size="sm"
            className="h-9"
            disabled={tracks.length === 0}
            onClick={handleGlobalShuffle}
          >
            <Shuffle className="h-3.5 w-3.5" />
            <span>Shuffle & Play</span>
          </Button>
        </div>
      </div>

      {/* Error State */}
      {libraryError && (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5 text-rose-500" />}
          title="Could not load music library"
          description={libraryError}
          action={
            <Button variant="secondary" size="sm" onClick={() => void refreshLibrary()}>
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </Button>
          }
        />
      )}

      {/* Loading state */}
      {!libraryError && libraryLoading && tracks.length === 0 && (
        <div className="glass-card rounded-2xl p-12 text-center text-sm text-slate-500 dark:text-slate-400">
          Loading music library…
        </div>
      )}

      {/* SONGS TAB */}
      {!libraryError && !libraryLoading && tab === 'songs' && (
        <>
          {sortedSongs.length === 0 ? (
            <EmptyState
              icon={<Music2 className="h-5 w-5" />}
              title={favoritesOnly ? 'No favorite songs yet' : 'No music in your library'}
              description={
                favoritesOnly
                  ? 'Mark songs with a heart to find them quickly here.'
                  : 'Connect a local music folder in Settings when running the desktop app.'
              }
              action={
                favoritesOnly ? (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setFavoritesOnly(false)}
                  >
                    Show all songs
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <SongTable
              songs={sortedSongs}
              selectedId={selectedMedia?.id ?? null}
              getArtworkUrl={getTrackArtworkUrl}
              alphabetGroupBy={alphabetGroupBy}
              contextForTrack={() => ({ kind: 'single', label: 'Single song' })}
              onSelect={selectMedia}
              onToggleFavorite={toggleFavorite}
              onAddToQueue={(track) => addToQueue(track)}
              onOpenArtist={openArtistDetail}
              onOpenAlbum={(albumId) => openAlbumDetail(albumId)}
            />
          )}
        </>
      )}

      {/* ALBUMS TAB */}
      {!libraryError && !libraryLoading && tab === 'albums' && (
        <>
          {activeAlbum ? (
            <div className="space-y-6">
              <Button variant="ghost" size="sm" onClick={() => setSelectedAlbumId(null)}>
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Albums</span>
              </Button>

              <div className="glass-card rounded-2xl p-5 @min-[680px]/main:p-6 flex flex-col @min-[580px]/main:flex-row @min-[580px]/main:items-end gap-5 @min-[680px]/main:gap-6">
                <Artwork
                  palette={activeAlbum.artwork}
                  imageUrl={getAlbumArtworkUrl(activeAlbum.id)}
                  alt={activeAlbum.title}
                  rounded="xl"
                  className="w-28 @min-[580px]/main:w-36 @min-[860px]/main:w-40 shrink-0 shadow-lg"
                />
                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    Album
                  </p>
                  <h2 className="text-2xl @min-[680px]/main:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight break-words">
                    {activeAlbum.title}
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                    <button
                      type="button"
                      onClick={() => openArtistDetail(activeAlbum.artist)}
                      className="font-medium text-slate-900 dark:text-slate-100 hover:underline underline-offset-2 cursor-pointer"
                    >
                      {activeAlbum.artist}
                    </button>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span>{activeAlbum.year}</span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span>{activeAlbum.genre}</span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span>
                      {activeAlbum.trackCount} {activeAlbum.trackCount === 1 ? 'track' : 'tracks'}
                    </span>
                    <span className="text-slate-400" aria-hidden="true">·</span>
                    <span>{formatDurationVerbose(activeAlbum.totalDurationSec)}</span>
                  </p>

                  <div className="pt-2 flex flex-wrap items-center gap-2.5">
                    {activeAlbumTracks.some((t) => isMediaAvailable(t)) && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          const firstAvailable = activeAlbumTracks.find((t) =>
                            isMediaAvailable(t)
                          );
                          if (firstAvailable) {
                            selectMedia(firstAvailable, {
                              kind: 'album',
                              albumId: activeAlbum.id,
                              artist: activeAlbum.artist,
                              label: activeAlbum.title,
                            });
                          }
                        }}
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>Play Album</span>
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() =>
                        shuffleAndPlay(activeAlbumTracks, {
                          kind: 'album',
                          albumId: activeAlbum.id,
                          artist: activeAlbum.artist,
                          label: activeAlbum.title,
                        })
                      }
                    >
                      <Shuffle className="h-3.5 w-3.5" />
                      <span>Shuffle & Play</span>
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => setArtworkModalOpen(true)}
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Artwork</span>
                    </Button>
                  </div>
                </div>
              </div>

              {activeAlbumTracks.length === 0 ? (
                <EmptyState
                  icon={<Disc3 className="h-5 w-5" />}
                  title="No tracks found"
                  description="This album has no audio tracks in the library."
                />
              ) : (
                <SongTable
                  songs={activeAlbumTracks}
                  selectedId={selectedMedia?.id ?? null}
                  getArtworkUrl={getTrackArtworkUrl}
                  showTrackNumber
                  showArtist={false}
                  showAlbum={false}
                  contextForTrack={() => ({
                    kind: 'album',
                    albumId: activeAlbum.id,
                    artist: activeAlbum.artist,
                    label: activeAlbum.title,
                  })}
                  onSelect={selectMedia}
                  onToggleFavorite={toggleFavorite}
                  onAddToQueue={(track) => addToQueue(track)}
                />
              )}

              <AlbumArtworkModal
                open={artworkModalOpen}
                album={activeAlbum}
                onClose={() => setArtworkModalOpen(false)}
              />
            </div>
          ) : albums.length === 0 ? (
            <EmptyState
              icon={<Disc3 className="h-5 w-5" />}
              title="No albums found"
              description="Albums are grouped automatically from your local music tracks."
            />
          ) : (
            <div className="grid grid-cols-2 @min-[620px]/main:grid-cols-3 @min-[920px]/main:grid-cols-4 @min-[1220px]/main:grid-cols-5 gap-3.5 @min-[680px]/main:gap-4 @min-[920px]/main:gap-5">
              {albums.map((album) => (
                <button
                  key={album.id}
                  type="button"
                  onClick={() => openAlbumDetail(album.id)}
                  className="glass-card rounded-xl p-3.5 text-left hover:bg-white/85 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                >
                  <Artwork
                    palette={album.artwork}
                    imageUrl={getAlbumArtworkUrl(album.id)}
                    alt={album.title}
                    rounded="lg"
                  />
                  <div className="mt-3 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                      {album.title}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                      {album.artist}
                    </p>
                    <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                      {album.year} · {album.trackCount} {album.trackCount === 1 ? 'track' : 'tracks'} ·{' '}
                      {formatDurationVerbose(album.totalDurationSec)}
                    </p>
                  </div>
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* ARTISTS TAB */}
      {!libraryError && !libraryLoading && tab === 'artists' && (
        <>
          {activeArtist ? (
            <div className="space-y-8">
              <div className="space-y-5">
                <Button variant="ghost" size="sm" onClick={() => setSelectedArtistName(null)}>
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Back to Artists</span>
                </Button>

                <div className="glass-card rounded-2xl p-5 @min-[680px]/main:p-6 flex flex-col @min-[560px]/main:flex-row @min-[560px]/main:items-center gap-5 @min-[680px]/main:gap-6">
                  <Artwork
                    palette={activeArtist.artwork}
                    rounded="xl"
                    className="w-20 @min-[560px]/main:w-24 @min-[860px]/main:w-28 rounded-full shrink-0 shadow-lg"
                  />
                  <div className="min-w-0 flex-1 space-y-2">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Artist
                    </p>
                    <h2 className="text-2xl @min-[680px]/main:text-3xl font-semibold tracking-tight text-slate-900 dark:text-slate-50 leading-tight break-words">
                      {activeArtist.name}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300 tabular-nums">
                      {activeArtist.albumCount} {activeArtist.albumCount === 1 ? 'album' : 'albums'} ·{' '}
                      {activeArtist.trackCount} {activeArtist.trackCount === 1 ? 'track' : 'tracks'} ·{' '}
                      {activeArtist.genres.join(' · ')}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center gap-2.5">
                      {activeArtistTracks.some((t) => isMediaAvailable(t)) && (
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => {
                            const firstAvailable = activeArtistTracks.find((t) =>
                              isMediaAvailable(t)
                            );
                            if (firstAvailable) {
                              selectMedia(firstAvailable, {
                                kind: 'artist',
                                label: activeArtist.name,
                              });
                            }
                          }}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Play Songs</span>
                        </Button>
                      )}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() =>
                          shuffleAndPlay(activeArtistTracks, {
                            kind: 'artist',
                            label: activeArtist.name,
                          })
                        }
                      >
                        <Shuffle className="h-3.5 w-3.5" />
                        <span>Shuffle & Play</span>
                      </Button>
                    </div>
                  </div>
                </div>
              </div>

              {activeArtistAlbums.length > 0 && (
                <section>
                  <SectionHeader
                    title="Albums"
                    meta={`${activeArtistAlbums.length} ${activeArtistAlbums.length === 1 ? 'release' : 'releases'}`}
                  />
                  <div className="grid grid-cols-2 @min-[620px]/main:grid-cols-3 @min-[920px]/main:grid-cols-4 gap-3.5 @min-[680px]/main:gap-4 @min-[920px]/main:gap-5">
                    {activeArtistAlbums.map((album) => (
                      <button
                        key={album.id}
                        type="button"
                        onClick={() => openAlbumDetail(album.id)}
                        className="glass-card rounded-xl p-3.5 text-left hover:bg-white/85 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                      >
                        <Artwork
                          palette={album.artwork}
                          imageUrl={getAlbumArtworkUrl(album.id)}
                          alt={album.title}
                          rounded="lg"
                        />
                        <div className="mt-3 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                            {album.title}
                          </p>
                          <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                            {album.year} · {album.trackCount} {album.trackCount === 1 ? 'track' : 'tracks'} ·{' '}
                            {formatDurationVerbose(album.totalDurationSec)}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section>
                <SectionHeader
                  title="Songs"
                  meta={`${activeArtistTracks.length} ${activeArtistTracks.length === 1 ? 'track' : 'tracks'}`}
                />
                <SongTable
                  songs={activeArtistTracks}
                  selectedId={selectedMedia?.id ?? null}
                  getArtworkUrl={getTrackArtworkUrl}
                  showArtist={false}
                  contextForTrack={() => ({ kind: 'artist', label: activeArtist.name })}
                  onSelect={selectMedia}
                  onToggleFavorite={toggleFavorite}
                  onAddToQueue={(track) => addToQueue(track)}
                  onOpenAlbum={(albumId) => openAlbumDetail(albumId)}
                />
              </section>
            </div>
          ) : artists.length === 0 ? (
            <EmptyState
              icon={<UserRound className="h-5 w-5" />}
              title="No artists found"
              description="Artists appear automatically from your indexed music tracks."
            />
          ) : (
            <div className="grid grid-cols-2 @min-[620px]/main:grid-cols-3 @min-[920px]/main:grid-cols-4 @min-[1220px]/main:grid-cols-5 gap-3.5 @min-[680px]/main:gap-4 @min-[920px]/main:gap-5">
              {artists.map((artist) => (
                <button
                  key={artist.id}
                  type="button"
                  onClick={() => openArtistDetail(artist.name)}
                  className="glass-card rounded-xl p-4 flex flex-col items-start text-left hover:bg-white/85 dark:hover:bg-white/[0.06] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/60"
                >
                  <Artwork
                    palette={artist.artwork}
                    rounded="xl"
                    className="w-16 rounded-full"
                  />
                  <p className="mt-3.5 text-sm font-semibold text-slate-900 dark:text-slate-100 truncate w-full">
                    {artist.name}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {artist.albumCount} {artist.albumCount === 1 ? 'album' : 'albums'} ·{' '}
                    {artist.trackCount} {artist.trackCount === 1 ? 'track' : 'tracks'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400 dark:text-slate-500 truncate w-full">
                    {artist.genres.join(' · ')}
                  </p>
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
