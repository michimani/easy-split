# Easy Split

Chrome **Split View** helper: pick any eligible tab to pair with the active one, or one-click the next neighbor (`index + 1`).

Requires **Chrome 155+** (native `chrome.tabs.createSplit` API).

## Install (load unpacked)

### From a zip (recommended for trying a build)

1. Download `easy-split-*.zip` (from a [GitHub Release](https://github.com/michimani/easy-split/releases), the Actions artifact, or a shared build).
2. Unzip it — the folder should contain `manifest.json` at the top level.
3. Open `chrome://extensions`.
4. Turn on **Developer mode**.
5. Click **Load unpacked** and select the unzipped folder.

### From source

1. Clone this repository.
2. Install dependencies and build:

   ```bash
   npm install
   npm run build
   # optional: npm run package  → artifacts/easy-split-v*.zip
   ```

3. Open `chrome://extensions` → Developer mode → **Load unpacked** → select the `dist` folder.

After code changes, run `npm run build` again and click **Reload** on the extension card.

## CI

### Quality gates (PRs / `main`)

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs on every pull request and on pushes to `main`:

| Check name | Job | Steps |
|------------|-----|--------|
| **`Lint`** | `lint` | `npm ci` → `fmt:check` → `lint` |
| **`Typecheck`** | `typecheck` | `npm ci` → `typecheck` |
| **`Build`** | `build` | `npm ci` → `build` → package zip → artifact `easy-split-ci-build` |
| **`CI`** | `ci` | Aggregate — fails unless Lint, Typecheck, and Build all succeed |

**Branch protection:** require status check **`CI`** on `main` (Settings → Branches). Step-by-step: [`docs/required-status-checks.md`](docs/required-status-checks.md).  
(This agent cannot enable branch protection via API without admin access.)

Local: `npm run ci` (fmt + lint + typecheck + build).

### Release artifacts (`main` only)

[`.github/workflows/build-extension.yml`](.github/workflows/build-extension.yml) on push to `main` (and `workflow_dispatch`):

1. `npm ci` + `npm run build` + zip
2. Uploads Actions artifact **`easy-split-extension`** (90 days)
3. Publishes/updates a GitHub Release for the current `package.json` version (`easy-split-latest.zip` + versioned zip)

Manual re-run: **Actions → Build extension → Run workflow**.

## Requirements

| Item | Value |
|------|--------|
| Browser | Google Chrome **155** or newer |
| Manifest | V3 |
| Permissions | `notifications`, `tabs` |
| Host access | `<all_urls>` (last-active thumbnail capture only) |

Split orientation (side-by-side vs stacked) follows Chrome’s default; extensions cannot set it via API.

This extension does **not** use `chrome.debugger`. Hover previews are **cached last-active screenshots**, not live captures of inactive tabs.

## How to use

### Tab picker (toolbar)

1. Click the **Easy Split** toolbar icon.
2. The popup lists eligible tabs in the current window (same pin state and tab group; not already split).
3. The next tab (`index + 1`) is marked **Next** when eligible.
4. **Hover** a candidate to see its **last-active thumbnail** (captured when that tab was focused). If you have never focused it since install/reload, only title/URL show until you do.
5. **Click** a candidate to move it beside the active tab (when needed) and call `createSplit`.

### Neighbor one-click (shortcut)

1. Focus a tab that has another tab immediately after it.
2. Press **Alt+Shift+S** (customize under `chrome://extensions/shortcuts`).
3. If the active tab is **already in a Split View**, Chrome leaves the split (`tabs.unsplit`). Otherwise it puts the active tab and that neighbor into Split View — no picker.

To create a split, both tabs must:

- share the same pin state and tab group
- not already be in a split
- (for the shortcut) sit next to each other (`index + 1`); the picker will move a chosen tab beside the active one first

If something blocks the split or unsplit, the toolbar badge and a short notification explain why.

## Develop

Scaffolded from [simple-chrome-ex-template](https://github.com/michimani/simple-chrome-ex-template) (Vite + vanilla TypeScript).

```bash
npm install
npm run build   # output → dist/
npm run lint
npm run fmt
```

## License

[MIT](LICENSE)

## Author

[michimani](https://github.com/michimani)
