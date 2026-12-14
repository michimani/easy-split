import { showFeedback } from "./feedback";
import { failureMessage, splitWithNeighbor } from "./split";
import { installThumbnailCaptureStub } from "./thumbnail-stub";

const COMMAND_SPLIT = "split-with-neighbor";

async function runSplitWithNeighbor(): Promise<void> {
  const result = await splitWithNeighbor();

  if (result.ok) {
    await showFeedback("ok", "OK", "Split with the next tab.");
    return;
  }

  const { badge, message } = failureMessage(result);
  await showFeedback("error", badge, message);
}

chrome.action.onClicked.addListener(() => {
  void runSplitWithNeighbor();
});

chrome.commands.onCommand.addListener((command) => {
  if (command === COMMAND_SPLIT) {
    void runSplitWithNeighbor();
  }
});

installThumbnailCaptureStub();
