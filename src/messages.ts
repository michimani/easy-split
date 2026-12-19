import type { SplitCandidate, SplitResult } from "./split";

export const MSG = {
	LIST_CANDIDATES: "easy-split/list-candidates",
	SPLIT_NEIGHBOR: "easy-split/split-neighbor",
	SPLIT_WITH_TAB: "easy-split/split-with-tab",
} as const;

export type ListCandidatesResponse = {
	ok: true;
	activeTitle?: string;
	candidates: SplitCandidate[];
	blockedReason?: string;
};

export type SplitActionResponse = SplitResult;

export type ExtensionRequest =
	| { type: typeof MSG.LIST_CANDIDATES }
	| { type: typeof MSG.SPLIT_NEIGHBOR }
	| { type: typeof MSG.SPLIT_WITH_TAB; tabId: number };
