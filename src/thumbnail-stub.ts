/**
 * Stub for a later hover-preview feature: last-active tab thumbnails.
 * Not wired into MVP UI. Capture would use captureVisibleTab on activation.
 */

export type ThumbnailCacheEntry = {
  dataUrl: string;
  capturedAt: number;
  title?: string;
  url?: string;
  favIconUrl?: string;
};

/** In-memory map only; no persistence in this phase. */
const cache = new Map<number, ThumbnailCacheEntry>();

export function getCachedThumbnail(
  tabId: number,
): ThumbnailCacheEntry | undefined {
  return cache.get(tabId);
}

export function setCachedThumbnail(
  tabId: number,
  entry: ThumbnailCacheEntry,
): void {
  cache.set(tabId, entry);
}

export function forgetThumbnail(tabId: number): void {
  cache.delete(tabId);
}

/** Optional hook for future tabs.onActivated capture (no-op for MVP). */
export function installThumbnailCaptureStub(): void {
  // Intentionally empty until picker + preview ships.
}
