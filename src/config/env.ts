/**
 * Typed environment configuration parsed from EXPO_PUBLIC_* variables
 * with safe, bounded fallbacks so the app boots reliably out of the box.
 */
export interface AppEnvConfig {
  readonly apiBaseUrl: string;
  readonly apiPageSize: number;
  readonly apiTimeoutMs: number;
  readonly apiMaxRetries: number;
  readonly syncStaleMinutes: number;
  readonly imageCacheMaxBytes: number;
}

function parsePositiveInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  if (!raw) return fallback;
  const parsed = Number.parseInt(raw, 10);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    return fallback;
  }
  return parsed;
}

function normalizeBaseUrl(raw: string | undefined): string {
  const value = (raw ?? 'https://dogapi.dog/api/v2').trim();
  return value.endsWith('/') ? value.slice(0, -1) : value;
}

export const ENV: AppEnvConfig = {
  apiBaseUrl: normalizeBaseUrl(process.env.EXPO_PUBLIC_API_BASE_URL),
  apiPageSize: parsePositiveInt(process.env.EXPO_PUBLIC_API_PAGE_SIZE, 48, 10, 100),
  apiTimeoutMs: parsePositiveInt(process.env.EXPO_PUBLIC_API_TIMEOUT_MS, 12_000, 2_000, 60_000),
  apiMaxRetries: parsePositiveInt(process.env.EXPO_PUBLIC_API_MAX_RETRIES, 3, 0, 6),
  syncStaleMinutes: parsePositiveInt(process.env.EXPO_PUBLIC_SYNC_STALE_MINUTES, 15, 1, 1440),
  imageCacheMaxBytes:
    parsePositiveInt(process.env.EXPO_PUBLIC_IMAGE_CACHE_MAX_MB, 50, 5, 500) * 1024 * 1024,
};
