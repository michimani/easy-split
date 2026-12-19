export type SplitFailureReason =
	| "api_missing"
	| "no_active_tab"
	| "no_neighbor"
	| "already_split"
	| "pinned_mismatch"
	| "group_mismatch"
	| "neighbor_already_split"
	| "target_missing"
	| "target_self"
	| "target_wrong_window"
	| "create_failed"
	| "unsplit_failed";

export type SplitResult =
	| { ok: true; splitViewId: number; action?: "split" | "unsplit" }
	| { ok: false; reason: SplitFailureReason; detail?: string };

export type SplitCandidate = {
	id: number;
	title: string;
	url: string;
	favIconUrl?: string;
	index: number;
	lastAccessed: number;
	isNeighbor: boolean;
};

export function isInSplit(tab: chrome.tabs.Tab): boolean {
	const none =
		typeof chrome.tabs.SPLIT_VIEW_ID_NONE === "number"
			? chrome.tabs.SPLIT_VIEW_ID_NONE
			: -1;
	return (
		tab.splitViewId !== undefined &&
		tab.splitViewId !== none &&
		Number.isFinite(tab.splitViewId)
	);
}

function hasCreateSplit(): boolean {
	return typeof chrome.tabs.createSplit === "function";
}

function hasUnsplit(): boolean {
	return typeof chrome.tabs.unsplit === "function";
}

function samePinAndGroup(
	a: chrome.tabs.Tab,
	b: chrome.tabs.Tab,
): SplitFailureReason | null {
	if (a.pinned !== b.pinned) {
		return "pinned_mismatch";
	}
	if (a.groupId !== b.groupId) {
		return "group_mismatch";
	}
	return null;
}

async function getActiveTab(): Promise<chrome.tabs.Tab | undefined> {
	// Service worker / popup messaging: prefer last focused browser window.
	const [active] = await chrome.tabs.query({
		active: true,
		lastFocusedWindow: true,
	});
	return active;
}

/**
 * Tabs in the same window that can pair with the active tab via createSplit
 * (after an optional move). Neighbor (`index + 1`) is marked when present.
 */
export async function listSplitCandidates(): Promise<{
	active: chrome.tabs.Tab | undefined;
	candidates: SplitCandidate[];
	blockedReason?: SplitFailureReason;
}> {
	const active = await getActiveTab();
	if (!active?.id) {
		return {
			active: undefined,
			candidates: [],
			blockedReason: "no_active_tab",
		};
	}

	if (isInSplit(active)) {
		return { active, candidates: [], blockedReason: "already_split" };
	}

	const tabs = await chrome.tabs.query({ windowId: active.windowId });
	const neighborIndex = active.index + 1;
	const candidates: SplitCandidate[] = [];

	for (const tab of tabs) {
		if (tab.id === undefined || tab.id === active.id) {
			continue;
		}
		if (isInSplit(tab)) {
			continue;
		}
		if (samePinAndGroup(active, tab) !== null) {
			continue;
		}
		candidates.push({
			id: tab.id,
			title: tab.title?.trim() || "Untitled",
			url: tab.url || "",
			favIconUrl: tab.favIconUrl,
			index: tab.index,
			lastAccessed: tab.lastAccessed ?? 0,
			isNeighbor: tab.index === neighborIndex,
		});
	}

	candidates.sort((a, b) => {
		if (a.isNeighbor !== b.isNeighbor) {
			return a.isNeighbor ? -1 : 1;
		}
		if (a.lastAccessed !== b.lastAccessed) {
			return b.lastAccessed - a.lastAccessed;
		}
		return a.index - b.index;
	});

	return { active, candidates };
}

/**
 * Move `otherTabId` so it sits at active.index + 1 (accounting for index shifts).
 */
async function moveBesideActive(
	active: chrome.tabs.Tab,
	other: chrome.tabs.Tab,
): Promise<void> {
	if (active.id === undefined || other.id === undefined) {
		return;
	}
	if (other.index === active.index + 1) {
		return;
	}

	// If the other tab is to the left of active, moving it right shifts active down by 1.
	const targetIndex =
		other.index < active.index ? active.index : active.index + 1;

	await chrome.tabs.move(other.id, { index: targetIndex });
}

async function createSplitPair(
	activeId: number,
	otherId: number,
): Promise<SplitResult> {
	try {
		const splitViewId = await chrome.tabs.createSplit([activeId, otherId]);
		return { ok: true, splitViewId, action: "split" };
	} catch (err) {
		const detail = err instanceof Error ? err.message : String(err);
		return { ok: false, reason: "create_failed", detail };
	}
}

async function unsplitActiveTab(active: chrome.tabs.Tab): Promise<SplitResult> {
	if (!hasUnsplit()) {
		return { ok: false, reason: "api_missing" };
	}

	const splitViewId = active.splitViewId;
	if (
		splitViewId === undefined ||
		!Number.isFinite(splitViewId) ||
		!isInSplit(active)
	) {
		return { ok: false, reason: "unsplit_failed", detail: "No split view id." };
	}

	try {
		await chrome.tabs.unsplit(splitViewId);
		return { ok: true, splitViewId, action: "unsplit" };
	} catch (err) {
		const detail = err instanceof Error ? err.message : String(err);
		return { ok: false, reason: "unsplit_failed", detail };
	}
}

/**
 * Shortcut toggle: leave Split View when the active tab is already split;
 * otherwise split with the same-window neighbor at index + 1.
 */
export async function toggleNeighborSplit(): Promise<SplitResult> {
	const active = await getActiveTab();

	if (!active?.id) {
		return { ok: false, reason: "no_active_tab" };
	}

	if (isInSplit(active)) {
		return unsplitActiveTab(active);
	}

	return splitWithNeighbor();
}

/**
 * Split the active tab with the same-window neighbor at index + 1.
 * Does not move tabs or change pin/group state.
 */
export async function splitWithNeighbor(): Promise<SplitResult> {
	if (!hasCreateSplit()) {
		return { ok: false, reason: "api_missing" };
	}

	const active = await getActiveTab();

	if (!active?.id) {
		return { ok: false, reason: "no_active_tab" };
	}

	if (isInSplit(active)) {
		return { ok: false, reason: "already_split" };
	}

	const tabs = await chrome.tabs.query({ windowId: active.windowId });
	const neighbor = tabs.find((t) => t.index === active.index + 1);

	if (!neighbor?.id) {
		return { ok: false, reason: "no_neighbor" };
	}

	const mismatch = samePinAndGroup(active, neighbor);
	if (mismatch) {
		return { ok: false, reason: mismatch };
	}

	if (isInSplit(neighbor)) {
		return { ok: false, reason: "neighbor_already_split" };
	}

	return createSplitPair(active.id, neighbor.id);
}

/**
 * Split the active tab with a chosen same-window tab.
 * Moves the chosen tab beside the active one when needed.
 */
export async function splitWithTab(otherTabId: number): Promise<SplitResult> {
	if (!hasCreateSplit()) {
		return { ok: false, reason: "api_missing" };
	}

	const active = await getActiveTab();

	if (!active?.id) {
		return { ok: false, reason: "no_active_tab" };
	}

	if (active.id === otherTabId) {
		return { ok: false, reason: "target_self" };
	}

	if (isInSplit(active)) {
		return { ok: false, reason: "already_split" };
	}

	let other: chrome.tabs.Tab;
	try {
		other = await chrome.tabs.get(otherTabId);
	} catch {
		return { ok: false, reason: "target_missing" };
	}

	if (other.id === undefined) {
		return { ok: false, reason: "target_missing" };
	}

	if (other.windowId !== active.windowId) {
		return { ok: false, reason: "target_wrong_window" };
	}

	const mismatch = samePinAndGroup(active, other);
	if (mismatch) {
		return { ok: false, reason: mismatch };
	}

	if (isInSplit(other)) {
		return { ok: false, reason: "neighbor_already_split" };
	}

	try {
		await moveBesideActive(active, other);
	} catch (err) {
		const detail = err instanceof Error ? err.message : String(err);
		return { ok: false, reason: "create_failed", detail };
	}

	return createSplitPair(active.id, other.id);
}

export function failureMessage(result: Extract<SplitResult, { ok: false }>): {
	badge: string;
	message: string;
} {
	switch (result.reason) {
		case "api_missing":
			return {
				badge: "155+",
				message: "Needs Chrome 155+ (Split View API is missing).",
			};
		case "no_active_tab":
			return {
				badge: "!",
				message: "No active tab in this window.",
			};
		case "no_neighbor":
			return {
				badge: "N/A",
				message:
					"No next tab. Open or place a tab immediately after the active one.",
			};
		case "already_split":
			return {
				badge: "Spl",
				message: "This tab is already in a split view.",
			};
		case "neighbor_already_split":
			return {
				badge: "Spl",
				message: "That tab is already in a split view.",
			};
		case "pinned_mismatch":
			return {
				badge: "Pin",
				message:
					"Pinned state differs. Both tabs must be pinned or both unpinned.",
			};
		case "group_mismatch":
			return {
				badge: "G",
				message: "Tab group differs. Both tabs must share the same group.",
			};
		case "target_missing":
			return {
				badge: "!",
				message: "That tab is no longer available.",
			};
		case "target_self":
			return {
				badge: "!",
				message: "Pick a different tab to split with.",
			};
		case "target_wrong_window":
			return {
				badge: "!",
				message: "Choose a tab in the same window.",
			};
		case "create_failed":
			return {
				badge: "!",
				message: result.detail
					? `Split failed: ${result.detail}`
					: "Split failed.",
			};
		case "unsplit_failed":
			return {
				badge: "!",
				message: result.detail
					? `Could not leave split: ${result.detail}`
					: "Could not leave split view.",
			};
	}
}
