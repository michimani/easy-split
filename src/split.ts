export type SplitFailureReason =
  | "api_missing"
  | "no_active_tab"
  | "no_neighbor"
  | "already_split"
  | "pinned_mismatch"
  | "group_mismatch"
  | "neighbor_already_split"
  | "create_failed";

export type SplitResult =
  | { ok: true; splitViewId: number }
  | { ok: false; reason: SplitFailureReason; detail?: string };

function isInSplit(tab: chrome.tabs.Tab): boolean {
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

/**
 * Split the active tab with the same-window neighbor at index + 1.
 * Does not move tabs or change pin/group state.
 */
export async function splitWithNeighbor(): Promise<SplitResult> {
  if (!hasCreateSplit()) {
    return { ok: false, reason: "api_missing" };
  }

  const [active] = await chrome.tabs.query({
    active: true,
    currentWindow: true,
  });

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

  if (neighbor.pinned !== active.pinned) {
    return { ok: false, reason: "pinned_mismatch" };
  }

  if (neighbor.groupId !== active.groupId) {
    return { ok: false, reason: "group_mismatch" };
  }

  if (isInSplit(neighbor)) {
    return { ok: false, reason: "neighbor_already_split" };
  }

  try {
    const splitViewId = await chrome.tabs.createSplit([
      active.id,
      neighbor.id,
    ]);
    return { ok: true, splitViewId };
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    return { ok: false, reason: "create_failed", detail };
  }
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
        message: "The next tab is already in a split view.",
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
    case "create_failed":
      return {
        badge: "!",
        message: result.detail
          ? `Split failed: ${result.detail}`
          : "Split failed.",
      };
  }
}
