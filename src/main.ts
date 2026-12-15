import { showFeedback } from "./feedback";
import { installFocusCue, syncFocusCue } from "./focus-cue";
import {
	type ExtensionRequest,
	type GetThumbnailResponse,
	type ListCandidatesResponse,
	MSG,
	type SplitActionResponse,
} from "./messages";
import {
	failureMessage,
	listSplitCandidates,
	splitWithNeighbor,
	splitWithTab,
	toggleNeighborSplit,
} from "./split";
import {
	getCachedThumbnail,
	installThumbnailCaptureStub,
} from "./thumbnail-stub";

const COMMAND_SPLIT = "split-with-neighbor";

async function runToggleNeighborSplit(): Promise<void> {
	const result = await toggleNeighborSplit();

	if (result.ok) {
		const message =
			result.action === "unsplit"
				? "Left split view."
				: "Split with the next tab.";
		await showFeedback("ok", "OK", message);
		await syncFocusCue();
		return;
	}

	const { badge, message } = failureMessage(result);
	await showFeedback("error", badge, message);
}

async function runSplitWithTab(tabId: number): Promise<SplitActionResponse> {
	const result = await splitWithTab(tabId);

	if (result.ok) {
		await showFeedback("ok", "OK", "Split view created.");
		await syncFocusCue();
		return result;
	}

	const { badge, message } = failureMessage(result);
	await showFeedback("error", badge, message);
	return result;
}

chrome.commands.onCommand.addListener((command) => {
	if (command === COMMAND_SPLIT) {
		void runToggleNeighborSplit();
	}
});

chrome.runtime.onMessage.addListener(
	(message: ExtensionRequest, _sender, sendResponse) => {
		void (async () => {
			switch (message.type) {
				case MSG.LIST_CANDIDATES: {
					const { active, candidates, blockedReason } =
						await listSplitCandidates();
					const response: ListCandidatesResponse = {
						ok: true,
						activeTitle: active?.title,
						candidates,
						blockedReason,
					};
					sendResponse(response);
					return;
				}
				case MSG.GET_THUMBNAIL: {
					const response: GetThumbnailResponse = {
						ok: true,
						entry: getCachedThumbnail(message.tabId),
					};
					sendResponse(response);
					return;
				}
				case MSG.SPLIT_NEIGHBOR: {
					const result = await splitWithNeighbor();
					if (result.ok) {
						await showFeedback("ok", "OK", "Split with the next tab.");
						await syncFocusCue();
					} else {
						const { badge, message: text } = failureMessage(result);
						await showFeedback("error", badge, text);
					}
					sendResponse(result satisfies SplitActionResponse);
					return;
				}
				case MSG.SPLIT_WITH_TAB: {
					sendResponse(await runSplitWithTab(message.tabId));
					return;
				}
				default: {
					sendResponse({ ok: false, reason: "create_failed" });
				}
			}
		})();
		return true;
	},
);

installThumbnailCaptureStub();
installFocusCue();
