import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ChevronRight,
  Clock,
  Disc3,
  Film,
  ListMusic,
  Music2,
  Search,
  UserRound,
  X,
} from 'lucide-react';
import { useAidem } from '../../context/AidemContext';
import { formatDuration, formatDurationVerbose } from '../../utils/format';
import { getAvailabilityLabel, isMediaAvailable } from '../../utils/library';
import { Artwork } from './Artwork';

type SearchScope = 'all' | 'songs' | 'albums' | 'artists' | 'videos' | 'playlists';

export function GlobalSearchModal() {
  const {
    route,
    searchOpen,
    setSearchOpen,
    globalQuery,
    setGlobalQuery,
    recentSearches,
    addRecentSearch,
    removeRecentSearch,
    clearRecentSearches,
    tracks,
    albums,
    artists,
    videos,
    playlists,
    getAlbumArtworkUrl,
    getTrackArtworkUrl,
    selectMedia,
    openPlaylist,
    openMusicFilter,
    setRoute,
  } = useAidem();

  const [scope, setScope] = useState<SearchScope>('all');

  useEffect(() => {
    if (!searchOpen) return;
    if (route === 'music') {
      setScope('songs');
    } else if (route === 'videos') {
      setScope('videos');
    } else if (route === 'playlists') {
      setScope('playlists');
    } else {
      setScope('all');
    }
  }, [searchOpen, route]);

  const query = globalQuery.trim().toLowerCase();

  const results = useMemo(() => {
    const showSongs = scope === 'all' || scope === 'songs';
    const showAlbums = scope === 'all' || scope === 'albums';
    const showArtists = scope === 'all' || scope === 'artists';
    const showVideos = scope === 'all' || scope === 'videos';
    const showPlaylists = scope === 'all' || scope === 'playlists';

    const matchedTracks = showSongs
      ? tracks.filter((t) =>
          query
            ? t.title.toLowerCase().includes(query) ||
              t.artist.toLowerCase().includes(query) ||
              t.album.toLowerCase().includes(query)
            : true
        )
      : [];

    const matchedAlbums = showAlbums
      ? albums.filter((a) =>
          query
            ? a.title.toLowerCase().includes(query) ||
              a.artist.toLowerCase().includes(query)
            : true
        )
      : [];

    const matchedArtists = showArtists
      ? artists.filter((ar) => (query ? ar.name.toLowerCase().includes(query) : true))
      : [];

    const matchedVideos = showVideos
      ? videos.filter((v) =>
          query
            ? v.title.toLowerCase().includes(query) ||
              v.folderLabel.toLowerCase().includes(query)
            : true
        )
      : [];

    const matchedPlaylists = showPlaylists
      ? playlists.filter((p) =>
          query
            ? p.name.toLowerCase().includes(query) ||
              p.description.toLowerCase().includes(query)
            : true
        )
      : [];

    const cap = (arr: number) => (query ? arr : Math.min(arr, scope === 'all' ? 3 : 6));

    return {
      tracks: matchedTracks.slice(0, cap(matchedTracks.length)),
      albums: matchedAlbums.slice(0, cap(matchedAlbums.length)),
      artists: matchedArtists.slice(0, cap(matchedArtists.length)),
      videos: matchedVideos.slice(0, cap(matchedVideos.length)),
      playlists: matchedPlaylists.slice(0, cap(matchedPlaylists.length)),
    };
  }, [query, scope, tracks, albums, artists, videos, playlists]);

  if (!searchOpen || typeof document === 'undefined') return null;

  const hasResults =
    results.tracks.length > 0 ||
    results.albums.length > 0 ||
    results.artists.length > 0 ||
    results.videos.length > 0 ||
    results.playlists.length > 0;

  const commitQueryIfPresent = () => {
    if (globalQuery.trim()) {
      addRecentSearch(globalQuery.trim());
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center pt-[10vh] px-4 bg-slate-950/55 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Global search"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-2xl border border-slate-900/12 dark:border-white/12 bg-white/95 dark:bg-[#131720]/96 backdrop-blur-2xl shadow-2xl overflow-hidden">
        {/* Search Input Row */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            commitQueryIfPresent();
          }}
          className="flex items-center gap-3 px-4 h-14 border-b border-slate-900/[0.08] dark:border-white/[0.08]"
        >
          <Search className="h-4 w-4 text-slate-400 shrink-0" />
          <input
            type="text"
            autoFocus
            value={globalQuery}
            onChange={(e) => setGlobalQuery(e.target.value)}
            placeholder="Search songs, albums, artists, videos, or playlists..."
            className="flex-1 min-w-0 bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none"
          />
          {globalQuery && (
            <button
              type="button"
              onClick={() => setGlobalQuery('')}
              aria-label="Clear search"
              className="text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setSearchOpen(false)}
            className="px-2 py-1 text-xs font-mono text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 rounded border border-slate-900/10 dark:border-white/10 cursor-pointer"
          >
            Esc
          </button>
        </form>

        {/* Scope Filters */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-slate-900/[0.06] dark:border-white/[0.06] overflow-x-auto aidem-scroll shrink-0">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'songs', label: 'Songs' },
              { id: 'albums', label: 'Albums' },
              { id: 'artists', label: 'Artists' },
              { id: 'videos', label: 'Videos' },
              { id: 'playlists', label: 'Playlists' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setScope(item.id)}
              className={`h-7 px-3 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                scope === item.id
                  ? 'bg-blue-600/12 text-blue-700 dark:bg-blue-500/18 dark:text-blue-300'
                  : 'text-slate-600 dark:text-slate-400 hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.05]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Results & Recent Searches */}
        <div className="flex-1 min-h-0 overflow-y-auto aidem-scroll p-3 space-y-5">
          {/* Recent Searches (shown when input is empty) */}
          {!query && recentSearches.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Recent Searches
                </span>
                <button
                  type="button"
                  onClick={clearRecentSearches}
                  className="text-xs text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                >
                  Clear All
                </button>
              </div>
              <div className="space-y-0.5">
                {recentSearches.map((term) => (
                  <div
                    key={term}
                    className="group flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalQuery(term);
                        addRecentSearch(term);
                      }}
                      className="flex-1 flex items-center gap-2.5 text-left min-w-0 text-sm text-slate-700 dark:text-slate-200 cursor-pointer"
                    >
                      <Clock className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                      <span className="truncate">{term}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => removeRecentSearch(term)}
                      aria-label={`Remove "${term}" from recent searches`}
                      className="inline-flex items-center justify-center h-6 w-6 rounded text-slate-400 hover:text-slate-800 dark:hover:text-slate-100 cursor-pointer shrink-0"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {!hasResults && (
            <div className="py-12 text-center">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                No matches for "{globalQuery}"
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Try switching scope to All or searching by title, artist, album, or folder.
              </p>
              {scope !== 'all' && (
                <button
                  type="button"
                  onClick={() => setScope('all')}
                  className="mt-3 text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  Search across All categories
                </button>
              )}
            </div>
          )}

          {/* Songs */}
          {results.tracks.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Songs
                </span>
                <button
                  type="button"
                  onClick={() => {
                    commitQueryIfPresent();
                    openMusicFilter({ tab: 'songs' });
                    setSearchOpen(false);
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  View Songs
                </button>
              </div>
              <div className="space-y-0.5">
                {results.tracks.map((track) => {
                  const available = isMediaAvailable(track);
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => {
                        commitQueryIfPresent();
                        selectMedia(track);
                        setSearchOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
                        !available ? 'opacity-65' : ''
                      }`}
                    >
                      <Artwork
                        palette={track.artwork}
                        imageUrl={getTrackArtworkUrl(track)}
                        alt={track.album}
                        rounded="md"
                        className="w-9 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {track.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {track.artist} · {track.album}
                          {!available ? ` · ${getAvailabilityLabel(track.availability)}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatDuration(track.durationSec)}
                      </span>
                      <Music2 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Albums — passes full albumId + artist identity to prevent title collisions */}
          {results.albums.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Albums
                </span>
                <button
                  type="button"
                  onClick={() => {
                    commitQueryIfPresent();
                    openMusicFilter({ tab: 'albums' });
                    setSearchOpen(false);
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  View Albums
                </button>
              </div>
              <div className="space-y-0.5">
                {results.albums.map((album) => (
                  <button
                    key={album.id}
                    type="button"
                    onClick={() => {
                      commitQueryIfPresent();
                      openMusicFilter({
                        tab: 'albums',
                        albumId: album.id,
                        album: album.title,
                        artist: album.artist,
                      });
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Artwork
                      palette={album.artwork}
                      imageUrl={getAlbumArtworkUrl(album.id)}
                      alt={album.title}
                      rounded="md"
                      className="w-9 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {album.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {album.artist} · {album.year} · {album.trackCount}{' '}
                        {album.trackCount === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                    <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 hidden sm:inline">
                      {formatDurationVerbose(album.totalDurationSec)}
                    </span>
                    <Disc3 className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Artists */}
          {results.artists.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Artists
                </span>
                <button
                  type="button"
                  onClick={() => {
                    commitQueryIfPresent();
                    openMusicFilter({ tab: 'artists' });
                    setSearchOpen(false);
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  View Artists
                </button>
              </div>
              <div className="space-y-0.5">
                {results.artists.map((artist) => (
                  <button
                    key={artist.id}
                    type="button"
                    onClick={() => {
                      commitQueryIfPresent();
                      openMusicFilter({ tab: 'artists', artist: artist.name });
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <Artwork palette={artist.artwork} rounded="xl" className="w-9 rounded-full shrink-0" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {artist.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate tabular-nums">
                        {artist.albumCount} {artist.albumCount === 1 ? 'album' : 'albums'} ·{' '}
                        {artist.trackCount} {artist.trackCount === 1 ? 'track' : 'tracks'}
                      </p>
                    </div>
                    <UserRound className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Videos */}
          {results.videos.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Videos
                </span>
                <button
                  type="button"
                  onClick={() => {
                    commitQueryIfPresent();
                    setRoute('videos');
                    setSearchOpen(false);
                  }}
                  className="text-xs text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  View Videos
                </button>
              </div>
              <div className="space-y-0.5">
                {results.videos.map((video) => {
                  const available = isMediaAvailable(video);
                  return (
                    <button
                      key={video.id}
                      type="button"
                      onClick={() => {
                        commitQueryIfPresent();
                        selectMedia(video);
                        setSearchOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer ${
                        !available ? 'opacity-65' : ''
                      }`}
                    >
                      <Artwork
                        palette={video.artwork}
                        aspect="video"
                        rounded="md"
                        kind="video"
                        className="w-14 shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                          {video.title}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {video.folderLabel} · {video.resolution} · {video.format}
                          {!available ? ` · ${getAvailabilityLabel(video.availability)}` : ''}
                        </p>
                      </div>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 shrink-0">
                        {formatDuration(video.durationSec)}
                      </span>
                      <Film className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Playlists */}
          {results.playlists.length > 0 && (
            <div>
              <div className="flex items-center justify-between px-2 pb-1.5">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Playlists
                </span>
              </div>
              <div className="space-y-0.5">
                {results.playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      commitQueryIfPresent();
                      openPlaylist(pl.id);
                      setSearchOpen(false);
                    }}
                    className="w-full flex items-center gap-3 px-2 py-2 rounded-lg text-left hover:bg-slate-900/[0.05] dark:hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    <div className="flex items-center justify-center h-9 w-9 rounded-md bg-slate-900/[0.06] dark:bg-white/[0.07] text-slate-500 dark:text-slate-400 shrink-0">
                      <ListMusic className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {pl.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                        {pl.items.length} {pl.items.length === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                    <ChevronRight className="h-4 w-4 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
