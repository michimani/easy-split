import { setFocusCueBadgeSuspended, syncFocusCue } from "./focus-cue";

const DEFAULT_TITLE = "Easy Split — pick a tab";
const FEEDBACK_CLEAR_MS = 3500;

let clearTimer: ReturnType<typeof setTimeout> | undefined;
/** Tab that received the ephemeral feedback badge (tab-scoped overrides global). */
let feedbackTabId: number | undefined;

export type FeedbackKind = "ok" | "error";

function badgeColor(kind: FeedbackKind): string {
	return kind === "ok" ? "#1B7F4A" : "#B3261E";
}

/**
 * Brief toolbar badge + tooltip, plus a notification when available.
 */
export async function showFeedback(
	kind: FeedbackKind,
	badge: string,
	message: string,
): Promise<void> {
	console[kind === "ok" ? "info" : "warn"](`[Easy Split] ${message}`);

	if (clearTimer !== undefined) {
		clearTimeout(clearTimer);
		clearTimer = undefined;
	}

	// Pause focus-cue badge writes so clearCueForTab / sync won't blank OK.
	setFocusCueBadgeSuspended(true);

	const [active] = await chrome.tabs.query({
		active: true,
		lastFocusedWindow: true,
	});
	feedbackTabId = active?.id;

	const color = badgeColor(kind);
	const ops: Promise<unknown>[] = [
		chrome.action.setBadgeText({ text: badge }),
		chrome.action.setBadgeBackgroundColor({ color }),
		chrome.action.setTitle({ title: message }),
	];

	// Tab-scoped focus badges win over the global badge on the current tab;
	// write feedback onto that tabId so OK/error shows immediately.
	if (feedbackTabId !== undefined) {
		ops.push(
			chrome.action.setBadgeText({ text: badge, tabId: feedbackTabId }),
			chrome.action.setBadgeBackgroundColor({
				color,
				tabId: feedbackTabId,
			}),
			chrome.action.setTitle({ title: message, tabId: feedbackTabId }),
		);
	}

	await Promise.all(ops);

	try {
		await chrome.notifications.create({
			type: "basic",
			iconUrl: chrome.runtime.getURL("images/icon-128.png"),
			title: kind === "ok" ? "Easy Split" : "Easy Split — could not split",
			message,
		});
	} catch (err) {
		console.debug("[Easy Split] notification skipped:", err);
	}

	clearTimer = setTimeout(() => {
		void clearFeedback();
	}, FEEDBACK_CLEAR_MS);
}

export async function clearFeedback(): Promise<void> {
	clearTimer = undefined;
	const tabId = feedbackTabId;
	feedbackTabId = undefined;
	setFocusCueBadgeSuspended(false);

	const ops: Promise<unknown>[] = [
		chrome.action.setBadgeText({ text: "" }),
		chrome.action.setTitle({ title: DEFAULT_TITLE }),
	];
	if (tabId !== undefined) {
		ops.push(
			chrome.action.setBadgeText({ text: "", tabId }),
			chrome.action.setTitle({ title: "", tabId }),
		);
	}
	await Promise.all(ops);
	await syncFocusCue();
}
