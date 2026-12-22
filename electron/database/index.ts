export {
  AidemDatabaseManager,
  DatabaseAccessError,
  openAidemDatabase,
  type OpenDatabaseOptions,
} from './connection';
export {
  DatabaseVersionError,
  createDatabaseBackup,
  getBackupsDirectory,
  listAppliedMigrations,
  runMigrations,
  type MigrationRunResult,
} from './migrations';
export { createRepositories, type AidemRepositories } from './repositories';
export { INITIAL_MIGRATIONS, type Migration } from './schema';
export * from './types';
export {
  assertNonDataUrlReference,
  normalizeMediaPath,
  normalizeSearchQuery,
} from './utils';
