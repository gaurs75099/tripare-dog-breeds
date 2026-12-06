import { useEffect, useState } from 'react';

export function formatFreshness(lastSyncedAt: number | null, now = Date.now()): string {
  if (lastSyncedAt === null) {
    return 'Never synced';
  }
  const diffMs = Math.max(0, now - lastSyncedAt);
  const seconds = Math.floor(diffMs / 1000);
  if (seconds < 45) return 'Last synced just now';

  const minutes = Math.floor(seconds / 60);
  if (minutes === 1) return 'Last synced 1 minute ago';
  if (minutes < 60) return `Last synced ${minutes} minutes ago`;

  const hours = Math.floor(minutes / 60);
  if (hours === 1) return 'Last synced 1 hour ago';
  if (hours < 24) return `Last synced ${hours} hours ago`;

  const days = Math.floor(hours / 24);
  if (days === 1) return 'Last synced 1 day ago';
  return `Last synced ${days} days ago`;
}

export function useFreshnessLabel(lastSyncedAt: number | null): string {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    setNow(Date.now());
    const interval = setInterval(() => {
      setNow(Date.now());
    }, 60_000);
    return () => clearInterval(interval);
  }, [lastSyncedAt]);

  return formatFreshness(lastSyncedAt, now);
}
