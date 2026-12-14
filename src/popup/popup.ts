import {
	type ExtensionRequest,
	type GetThumbnailResponse,
	type ListCandidatesResponse,
	MSG,
	type SplitActionResponse,
} from "../messages";
import type { SplitCandidate } from "../split";

const listEl = document.getElementById("list") as HTMLUListElement;
const statusEl = document.getElementById("status") as HTMLParagraphElement;
const subtitleEl = document.getElementById("subtitle") as HTMLParagraphElement;
const previewEl = document.getElementById("preview") as HTMLElement;
const previewImage = document.getElementById(
	"preview-image",
) as HTMLImageElement;
const previewEmpty = document.getElementById(
	"preview-empty",
) as HTMLParagraphElement;
const previewMeta = document.getElementById(
	"preview-meta",
) as HTMLParagraphElement;

function send<T>(message: ExtensionRequest): Promise<T> {
	return chrome.runtime.sendMessage(message) as Promise<T>;
}

function showStatus(text: string): void {
	statusEl.hidden = false;
	statusEl.textContent = text;
}

function hidePreview(): void {
	previewEl.hidden = true;
	previewImage.removeAttribute("src");
	previewImage.hidden = true;
	previewEmpty.hidden = true;
	previewMeta.textContent = "";
}

async function showPreview(candidate: SplitCandidate): Promise<void> {
	previewEl.hidden = false;
	previewMeta.textContent = candidate.title;

	const response = await send<GetThumbnailResponse>({
		type: MSG.GET_THUMBNAIL,
		tabId: candidate.id,
	});

	if (response?.entry?.dataUrl) {
		previewImage.hidden = false;
		previewEmpty.hidden = true;
		previewImage.src = response.entry.dataUrl;
		const ageSec = Math.max(
			0,
			Math.round((Date.now() - response.entry.capturedAt) / 1000),
		);
		previewMeta.textContent =
			ageSec < 5
				? `${candidate.title} · just now`
				: `${candidate.title} · ${ageSec}s ago`;
		return;
	}

	previewImage.hidden = true;
	previewEmpty.hidden = false;
	previewMeta.textContent = candidate.title;
}

function shortenUrl(url: string): string {
	try {
		const u = new URL(url);
		return `${u.host}${u.pathname}`.replace(/\/$/, "") || u.host;
	} catch {
		return url;
	}
}

async function pickTab(tabId: number): Promise<void> {
	const result = await send<SplitActionResponse>({
		type: MSG.SPLIT_WITH_TAB,
		tabId,
	});
	if (result?.ok) {
		window.close();
		return;
	}
	showStatus("Could not create split. Check badge / notification.");
}

function renderCandidate(candidate: SplitCandidate): HTMLLIElement {
	const li = document.createElement("li");
	const button = document.createElement("button");
	button.type = "button";
	button.className = candidate.isNeighbor ? "item is-neighbor" : "item";
	if (candidate.favIconUrl) {
		const img = document.createElement("img");
		img.className = "favicon";
		img.width = 16;
		img.height = 16;
		img.alt = "";
		img.src = candidate.favIconUrl;
		img.addEventListener("error", () => {
			img.replaceWith(
				Object.assign(document.createElement("span"), {
					className: "favicon-fallback",
				}),
			);
		});
		button.append(img);
	} else {
		const fallback = document.createElement("span");
		fallback.className = "favicon-fallback";
		button.append(fallback);
	}

	const copy = document.createElement("span");
	copy.className = "copy";
	const title = document.createElement("span");
	title.className = "title";
	title.textContent = candidate.title;
	const url = document.createElement("span");
	url.className = "url";
	url.textContent = shortenUrl(candidate.url) || "No URL";
	copy.append(title, url);
	button.append(copy);

	if (candidate.isNeighbor) {
		const badge = document.createElement("span");
		badge.className = "badge";
		badge.textContent = "Next";
		button.append(badge);
	}

	button.addEventListener("mouseenter", () => {
		void showPreview(candidate);
	});
	button.addEventListener("focus", () => {
		void showPreview(candidate);
	});
	button.addEventListener("click", () => {
		void pickTab(candidate.id);
	});

	li.append(button);
	return li;
}

async function init(): Promise<void> {
	hidePreview();

	const data = await send<ListCandidatesResponse>({
		type: MSG.LIST_CANDIDATES,
	});

	if (!data?.ok) {
		showStatus("Could not load tabs.");
		return;
	}

	if (data.activeTitle) {
		subtitleEl.textContent = `Split with “${data.activeTitle}”. Hover for last-active preview.`;
	}

	if (data.blockedReason === "already_split") {
		showStatus("The active tab is already in a split view.");
		return;
	}

	if (data.blockedReason === "no_active_tab") {
		showStatus("No active tab in this window.");
		return;
	}

	if (data.candidates.length === 0) {
		showStatus(
			"No eligible tabs. Candidates need the same pin state and tab group, and must not already be split.",
		);
		return;
	}

	listEl.replaceChildren(...data.candidates.map(renderCandidate));
}

void init();
