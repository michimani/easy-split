import {
	type ExtensionRequest,
	type ListCandidatesResponse,
	MSG,
	type SplitActionResponse,
} from "../messages";
import type { SplitCandidate } from "../split";

const listEl = document.getElementById("list") as HTMLUListElement;
const statusEl = document.getElementById("status") as HTMLParagraphElement;
const subtitleEl = document.getElementById("subtitle") as HTMLParagraphElement;
const searchEl = document.getElementById("search") as HTMLInputElement;
const searchWrapEl = document.querySelector(".search-wrap") as HTMLElement;

let allCandidates: SplitCandidate[] = [];
let visibleCandidates: SplitCandidate[] = [];
let activeIndex = 0;
let picking = false;

function send<T>(message: ExtensionRequest): Promise<T> {
	return chrome.runtime.sendMessage(message) as Promise<T>;
}

function showStatus(text: string): void {
	statusEl.hidden = false;
	statusEl.textContent = text;
}

function hideStatus(): void {
	statusEl.hidden = true;
	statusEl.textContent = "";
}

function shortenUrl(url: string): string {
	try {
		const u = new URL(url);
		return `${u.host}${u.pathname}`.replace(/\/$/, "") || u.host;
	} catch {
		return url;
	}
}

function matchesQuery(candidate: SplitCandidate, query: string): boolean {
	if (!query) {
		return true;
	}

	const title = candidate.title.toLowerCase();
	if (title.includes(query)) {
		return true;
	}

	try {
		const parsed = new URL(candidate.url);
		return (
			parsed.host.toLowerCase().includes(query) ||
			parsed.pathname.toLowerCase().includes(query)
		);
	} catch {
		return candidate.url.toLowerCase().includes(query);
	}
}

function optionId(tabId: number): string {
	return `candidate-${tabId}`;
}

function syncActiveOption(): void {
	const buttons = listEl.querySelectorAll<HTMLButtonElement>(".item");
	buttons.forEach((button, index) => {
		const isActive = index === activeIndex;
		button.classList.toggle("is-active", isActive);
		button.setAttribute("aria-selected", isActive ? "true" : "false");
		button.tabIndex = isActive ? 0 : -1;
	});

	const active = visibleCandidates[activeIndex];
	if (active) {
		searchEl.setAttribute("aria-activedescendant", optionId(active.id));
		document.getElementById(optionId(active.id))?.scrollIntoView({
			block: "nearest",
		});
	} else {
		searchEl.removeAttribute("aria-activedescendant");
	}
}

function moveActive(delta: number): void {
	if (visibleCandidates.length === 0) {
		return;
	}
	const last = visibleCandidates.length - 1;
	activeIndex = Math.min(last, Math.max(0, activeIndex + delta));
	syncActiveOption();
}

async function pickTab(tabId: number): Promise<void> {
	if (picking) {
		return;
	}
	picking = true;
	const result = await send<SplitActionResponse>({
		type: MSG.SPLIT_WITH_TAB,
		tabId,
	});
	if (result?.ok) {
		window.close();
		return;
	}
	picking = false;
	showStatus("Could not create split. Check badge / notification.");
}

function renderCandidate(
	candidate: SplitCandidate,
	index: number,
): HTMLLIElement {
	const li = document.createElement("li");
	const button = document.createElement("button");
	button.type = "button";
	button.id = optionId(candidate.id);
	button.className = candidate.isNeighbor ? "item is-neighbor" : "item";
	button.setAttribute("role", "option");
	button.setAttribute(
		"aria-selected",
		index === activeIndex ? "true" : "false",
	);
	button.tabIndex = index === activeIndex ? 0 : -1;
	if (index === activeIndex) {
		button.classList.add("is-active");
	}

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

	button.addEventListener("click", () => {
		void pickTab(candidate.id);
	});
	button.addEventListener("mouseenter", () => {
		activeIndex = index;
		syncActiveOption();
	});

	li.append(button);
	return li;
}

function renderVisible(): void {
	const query = searchEl.value.trim().toLowerCase();
	visibleCandidates = allCandidates.filter((candidate) =>
		matchesQuery(candidate, query),
	);

	if (visibleCandidates.length === 0) {
		activeIndex = 0;
		listEl.replaceChildren();
		searchEl.removeAttribute("aria-activedescendant");
		showStatus("No matching tabs.");
		return;
	}

	if (activeIndex >= visibleCandidates.length) {
		activeIndex = 0;
	}

	hideStatus();
	listEl.replaceChildren(
		...visibleCandidates.map((candidate, index) =>
			renderCandidate(candidate, index),
		),
	);
	syncActiveOption();
}

function onPickerKeydown(event: KeyboardEvent): void {
	if (event.key === "Escape") {
		event.preventDefault();
		window.close();
		return;
	}

	if (visibleCandidates.length === 0) {
		return;
	}

	if (event.key === "ArrowDown") {
		event.preventDefault();
		moveActive(1);
		return;
	}

	if (event.key === "ArrowUp") {
		event.preventDefault();
		moveActive(-1);
		return;
	}

	if (event.key === "Enter") {
		const candidate = visibleCandidates[activeIndex];
		if (!candidate) {
			return;
		}
		event.preventDefault();
		void pickTab(candidate.id);
	}
}

async function init(): Promise<void> {
	searchWrapEl.hidden = true;

	const data = await send<ListCandidatesResponse>({
		type: MSG.LIST_CANDIDATES,
	});

	if (!data?.ok) {
		showStatus("Could not load tabs.");
		return;
	}

	if (data.activeTitle) {
		subtitleEl.textContent = `Split with “${data.activeTitle}”.`;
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

	allCandidates = data.candidates;
	searchWrapEl.hidden = false;
	searchEl.setAttribute("aria-controls", "list");
	listEl.setAttribute("role", "listbox");
	renderVisible();

	searchEl.addEventListener("input", () => {
		activeIndex = 0;
		renderVisible();
	});
	document.addEventListener("keydown", onPickerKeydown);
	searchEl.focus();
}

void init();
