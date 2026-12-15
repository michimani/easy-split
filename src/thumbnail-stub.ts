/**
 * Last-active tab thumbnail cache for picker hover previews.
 * Captures only when a tab becomes active (captureVisibleTab).
 * Never uses chrome.debugger or inactive-tab live capture.
 */

export type ThumbnailCacheEntry = {
	dataUrl: string;
	capturedAt: number;
	title?: string;
	url?: string;
	favIconUrl?: string;
};

/** In-memory map only; lost if the service worker restarts. */
const cache = new Map<number, ThumbnailCacheEntry>();

/** Chrome rate-limits captureVisibleTab (~2/s). */
const CAPTURE_GAP_MS = 550;
let lastCaptureAt = 0;
let captureChain: Promise<void> = Promise.resolve();

const UNSUPPORTED_URL =
	/^(chrome|chrome-extension|chrome-search|chrome-untrusted|devtools|edge|about|view-source):/i;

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

function canCaptureUrl(url: string | undefined): boolean {
	if (!url) {
		return false;
	}
	return !UNSUPPORTED_URL.test(url);
}

async function captureActiveTab(tabId: number): Promise<void> {
	const tab = await chrome.tabs.get(tabId).catch(() => undefined);
	if (!tab || tab.id === undefined || tab.windowId === undefined) {
		return;
	}
	if (tab.incognito) {
		return;
	}
	if (!canCaptureUrl(tab.url)) {
		return;
	}

	const wait = Math.max(0, CAPTURE_GAP_MS - (Date.now() - lastCaptureAt));
	if (wait > 0) {
		await new Promise((r) => setTimeout(r, wait));
	}

	// Re-check: still active in that window?
	const [stillActive] = await chrome.tabs.query({
		active: true,
		windowId: tab.windowId,
	});
	if (!stillActive || stillActive.id !== tabId) {
		return;
	}

	try {
		const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
			format: "jpeg",
			quality: 60,
		});
		lastCaptureAt = Date.now();
		setCachedThumbnail(tabId, {
			dataUrl,
			capturedAt: lastCaptureAt,
			title: stillActive.title,
			url: stillActive.url,
			favIconUrl: stillActive.favIconUrl,
		});
	} catch (err) {
		console.debug("[Easy Split] thumbnail capture skipped:", err);
	}
}

function enqueueCapture(tabId: number): void {
	captureChain = captureChain
		.then(() => captureActiveTab(tabId))
		.catch(() => undefined);
}

/**
 * Capture when a tab becomes active; drop cache when a tab closes.
 */
export function installThumbnailCaptureStub(): void {
	chrome.tabs.onActivated.addListener(({ tabId }) => {
		enqueueCapture(tabId);
	});

	chrome.tabs.onRemoved.addListener((tabId) => {
		forgetThumbnail(tabId);
	});

	chrome.tabs.onReplaced.addListener((addedTabId, removedTabId) => {
		forgetThumbnail(removedTabId);
		enqueueCapture(addedTabId);
	});

	// Seed cache for the current active tab in every window.
	void chrome.tabs.query({ active: true }).then((tabs) => {
		for (const tab of tabs) {
			if (tab.id !== undefined) {
				enqueueCapture(tab.id);
			}
		}
	});
}
