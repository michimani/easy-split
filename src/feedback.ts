import {
	setFocusCueBadgeSuspended,
	suspendFocusBadges,
	syncFocusCue,
} from "./focus-cue";

const DEFAULT_TITLE = "Easy Split — pick a tab";
const FEEDBACK_CLEAR_MS = 3500;

let clearTimer: ReturnType<typeof setTimeout> | undefined;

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

	// Tab-scoped focus badges win over the global badge; clear them briefly.
	setFocusCueBadgeSuspended(true);
	await suspendFocusBadges();

	await Promise.all([
		chrome.action.setBadgeText({ text: badge }),
		chrome.action.setBadgeBackgroundColor({ color: badgeColor(kind) }),
		chrome.action.setTitle({ title: message }),
	]);

	try {
		await chrome.notifications.create({
			type: "basic",
			iconUrl: "images/icon-128.png",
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
	setFocusCueBadgeSuspended(false);
	await Promise.all([
		chrome.action.setBadgeText({ text: "" }),
		chrome.action.setTitle({ title: DEFAULT_TITLE }),
	]);
	await syncFocusCue();
}
