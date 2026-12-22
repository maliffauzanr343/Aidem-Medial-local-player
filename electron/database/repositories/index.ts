import type Database from 'better-sqlite3';
import { CustomArtworkRepository } from './customArtworkRepository';
import { FavoritesRepository } from './favoritesRepository';
import { MediaFoldersRepository } from './mediaFoldersRepository';
import { PlaybackStateRepository } from './playbackStateRepository';
import { PlaylistsRepository } from './playlistsRepository';
import { QueueRepository } from './queueRepository';
import { RecentSearchesRepository } from './recentSearchesRepository';
import { SettingsRepository } from './settingsRepository';
import { TracksRepository } from './tracksRepository';
import { VideosRepository } from './videosRepository';

export interface AidemRepositories {
  mediaFolders: MediaFoldersRepository;
  tracks: TracksRepository;
  videos: VideosRepository;
  favorites: FavoritesRepository;
  playlists: PlaylistsRepository;
  customArtwork: CustomArtworkRepository;
  settings: SettingsRepository;
  recentSearches: RecentSearchesRepository;
  queue: QueueRepository;
  playbackState: PlaybackStateRepository;
}

export function createRepositories(db: Database.Database): AidemRepositories {
  return {
    mediaFolders: new MediaFoldersRepository(db),
    tracks: new TracksRepository(db),
    videos: new VideosRepository(db),
    favorites: new FavoritesRepository(db),
    playlists: new PlaylistsRepository(db),
    customArtwork: new CustomArtworkRepository(db),
    settings: new SettingsRepository(db),
    recentSearches: new RecentSearchesRepository(db),
    queue: new QueueRepository(db),
    playbackState: new PlaybackStateRepository(db),
  };
}

export {
  CustomArtworkRepository,
  FavoritesRepository,
  MediaFoldersRepository,
  PlaybackStateRepository,
  PlaylistsRepository,
  QueueRepository,
  RecentSearchesRepository,
  SettingsRepository,
  TracksRepository,
  VideosRepository,
};
