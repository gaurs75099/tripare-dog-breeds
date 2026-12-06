import { Platform } from 'react-native';

let registrationAttempted = false;

/**
 * Registers the lightweight image-caching Service Worker on Expo Web
 * so `https://images.dogapi.dog/*` thumbnails and photos render offline.
 */
export function registerWebImageCacheSW(): void {
  if (registrationAttempted || Platform.OS !== 'web') {
    return;
  }
  registrationAttempted = true;

  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return;
  }

  void navigator.serviceWorker
    .register('/sw.js', { scope: '/' })
    .catch(() => {
      // Service workers may be unavailable in restricted contexts or non-HTTPS origins
    });
}
