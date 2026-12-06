export const DB_NAME = 'tripare_dog_breeds.db';

export const CREATE_SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS groups (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  breed_count INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS breeds (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  group_id TEXT,
  size_band TEXT NOT NULL,
  coat_length TEXT,
  coat_type TEXT,
  hypoallergenic INTEGER NOT NULL DEFAULT 0,
  search_index TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_breeds_group_id ON breeds(group_id);
CREATE INDEX IF NOT EXISTS idx_breeds_name ON breeds(name);
CREATE INDEX IF NOT EXISTS idx_breeds_size_band ON breeds(size_band);

CREATE TABLE IF NOT EXISTS sync_metadata (
  key TEXT PRIMARY KEY NOT NULL,
  value_json TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS image_cache_index (
  cache_key TEXT PRIMARY KEY NOT NULL,
  url TEXT NOT NULL,
  variant TEXT NOT NULL,
  local_uri TEXT NOT NULL,
  byte_size INTEGER NOT NULL,
  last_accessed_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_image_cache_lru ON image_cache_index(last_accessed_at ASC);
`;
