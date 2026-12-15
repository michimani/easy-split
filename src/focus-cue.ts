/**
 * Practical focus cue for native Split View.
 * Chrome chrome-UI borders are not customizable; instead we mark the focused
 * split pane with a tab-scoped action badge and a temporary title prefix,
 * restoring the original title when focus leaves the split.
 */

import { isInSplit } from "./split";

/** Visible in the tab strip while this pane is focused in a split. */
export const FOCUS_TITLE_PREFIX = "▶ ";

/** Tab-scoped toolbar badge (short; Chrome truncates longer text). */
export const FOCUS_BADGE = "▶";

export const FOCUS_BADGE_COLOR = "#1565C0";

const FOCUS_ACTION_TITLE = "Easy Split — focused split pane";

const UNSUPPORTED_URL =
	/^(chrome|chrome-extension|chrome-search|chrome-untrusted|devtools|edge|about|view-source):/i;

/** Original document titles before we applied FOCUS_TITLE_PREFIX. */
const originalTitles = new Map<number, string>();

/** Tab ids that currently have a focus badge (title may be missing on restricted URLs). */
const badgedTabIds = new Set<number>();

/** When true, skip re-applying tab badges so ephemeral feedback stays visible. */
let badgeSuspended = false;

let syncChain: Promise<void> = Promise.resolve();

export function setFocusCueBadgeSuspended(suspended: boolean): void {
	badgeSuspended = suspended;
}

function enqueueSync(work: () => Promise<void>): void {
	syncChain = syncChain.then(work).catch(() => undefined);
}

function canScriptUrl(url: string | undefined): boolean {
	if (!url) {
		return false;
	}
	return !UNSUPPORTED_URL.test(url);
}

function stripFocusPrefix(title: string): string {
	return title.startsWith(FOCUS_TITLE_PREFIX)
		? title.slice(FOCUS_TITLE_PREFIX.length)
		: title;
}

async function setDocumentTitle(
	tabId: number,
	title: string,
): Promise<boolean> {
	try {
		await chrome.scripting.executeScript({
			target: { tabId },
			func: (nextTitle: string) => {
				document.title = nextTitle;
			},
			args: [title],
		});
		return true;
	} catch (err) {
		console.debug("[Easy Split] title cue skipped:", err);
		return false;
	}
}

async function clearCueForTab(tabId: number): Promise<void> {
	badgedTabIds.delete(tabId);
	const original = originalTitles.get(tabId);
	originalTitles.delete(tabId);

	await Promise.all([
		chrome.action.setBadgeText({ text: "", tabId }).catch(() => undefined),
		chrome.action.setTitle({ title: "", tabId }).catch(() => undefined),
	]);

	if (original !== undefined) {
		await setDocumentTitle(tabId, original);
	}
}

async function applyCueToTab(tab: chrome.tabs.Tab): Promise<void> {
	if (tab.id === undefined) {
		return;
	}

	const tabId = tab.id;
	badgedTabIds.add(tabId);

	// Keep ephemeral OK/error feedback visible on the toolbar.
	if (!badgeSuspended) {
		await Promise.all([
			chrome.action.setBadgeText({ text: FOCUS_BADGE, tabId }),
			chrome.action.setBadgeBackgroundColor({
				color: FOCUS_BADGE_COLOR,
				tabId,
			}),
			chrome.action.setTitle({ title: FOCUS_ACTION_TITLE, tabId }),
		]);
	}

	if (!canScriptUrl(tab.url)) {
		return;
	}

	const current = tab.title ?? "";
	const bare = stripFocusPrefix(current);

	if (!originalTitles.has(tabId)) {
		originalTitles.set(tabId, bare);
	} else if (!current.startsWith(FOCUS_TITLE_PREFIX)) {
		// Page (or navigation) replaced the title without our prefix.
		originalTitles.set(tabId, bare);
	}

	const original = originalTitles.get(tabId) ?? bare;
	const desired = FOCUS_TITLE_PREFIX + original;
	if (current !== desired) {
		await setDocumentTitle(tabId, desired);
	}
}

/**
 * Reconcile focus cues with the current active tabs in every window.
 * Safe to call often; work is serialized.
 */
export async function syncFocusCue(): Promise<void> {
	const actives = await chrome.tabs.query({ active: true });
	const shouldCue = new Map<number, chrome.tabs.Tab>();

	for (const tab of actives) {
		if (tab.id !== undefined && isInSplit(tab)) {
			shouldCue.set(tab.id, tab);
		}
	}

	const tracked = new Set<number>([...originalTitles.keys(), ...badgedTabIds]);

	for (const tabId of tracked) {
		if (!shouldCue.has(tabId)) {
			await clearCueForTab(tabId);
		}
	}

	for (const tab of shouldCue.values()) {
		await applyCueToTab(tab);
	}
}

/** Drop tab-scoped focus badges so a global feedback badge is visible. */
export async function suspendFocusBadges(): Promise<void> {
	const ids = [...badgedTabIds];
	await Promise.all(
		ids.map((tabId) =>
			chrome.action.setBadgeText({ text: "", tabId }).catch(() => undefined),
		),
	);
}

/**
 * Watch activation / split membership / title changes and keep cues in sync.
 */
export function installFocusCue(): void {
	chrome.tabs.onActivated.addListener(() => {
		enqueueSync(() => syncFocusCue());
	});

	chrome.tabs.onUpdated.addListener((_tabId, changeInfo) => {
		if (
			changeInfo.splitViewId !== undefined ||
			changeInfo.title !== undefined ||
			changeInfo.status === "complete" ||
			changeInfo.url !== undefined
		) {
			enqueueSync(() => syncFocusCue());
		}
	});

	chrome.tabs.onRemoved.addListener((tabId) => {
		originalTitles.delete(tabId);
		badgedTabIds.delete(tabId);
	});

	chrome.windows.onFocusChanged.addListener((windowId) => {
		if (windowId === chrome.windows.WINDOW_ID_NONE) {
			return;
		}
		enqueueSync(() => syncFocusCue());
	});

	enqueueSync(() => syncFocusCue());
}
