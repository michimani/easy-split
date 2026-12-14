/** Chrome 155+ Tabs Split View API typings (not yet in @types/chrome). */

declare namespace chrome.tabs {
  /** Sentinel: tab is not in a split view (Chrome 140+). */
  const SPLIT_VIEW_ID_NONE: number;

  interface Tab {
    /** Split view id when the tab is in a split; otherwise SPLIT_VIEW_ID_NONE (Chrome 140+). */
    splitViewId?: number;
  }

  /**
   * Puts two existing tabs into a native Split View.
   * @returns The new splitViewId.
   */
  function createSplit(tabIds: [number, number]): Promise<number>;

  /** Ends a Split View identified by splitViewId. */
  function unsplit(splitViewId: number): Promise<void>;

  interface CreateProperties {
    /** Create the new tab already split with an existing tab (Chrome 155+). */
    splitWithTabId?: number;
  }
}
