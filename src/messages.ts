import type { SplitCandidate, SplitResult } from "./split";
import type { ThumbnailCacheEntry } from "./thumbnail-stub";

export const MSG = {
	LIST_CANDIDATES: "easy-split/list-candidates",
	GET_THUMBNAIL: "easy-split/get-thumbnail",
	SPLIT_NEIGHBOR: "easy-split/split-neighbor",
	SPLIT_WITH_TAB: "easy-split/split-with-tab",
} as const;

export type ListCandidatesResponse = {
	ok: true;
	activeTitle?: string;
	candidates: SplitCandidate[];
	blockedReason?: string;
};

export type GetThumbnailResponse = {
	ok: true;
	entry?: ThumbnailCacheEntry;
};

export type SplitActionResponse = SplitResult;

export type ExtensionRequest =
	| { type: typeof MSG.LIST_CANDIDATES }
	| { type: typeof MSG.GET_THUMBNAIL; tabId: number }
	| { type: typeof MSG.SPLIT_NEIGHBOR }
	| { type: typeof MSG.SPLIT_WITH_TAB; tabId: number };
