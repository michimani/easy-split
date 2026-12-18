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

### Releases (tagpr)

Versioning and GitHub Releases are driven by [Songmu/tagpr](https://github.com/Songmu/tagpr):

1. Push (or merge) to `main` → [`.github/workflows/tagpr.yml`](.github/workflows/tagpr.yml) creates or updates a **release pull request** (`tagpr` label) with the next SemVer, changelog, and version bumps (`package.json` + `public/manifest.json`).
2. Merge that release PR when you are ready to ship.
3. The next tagpr run on `main` creates the `v*` tag and a GitHub Release, then builds the extension and uploads `easy-split-latest.zip` + a versioned zip as release assets.

Config: [`.tagpr`](.tagpr), release-note categories: [`.github/release.yml`](.github/release.yml).

Bump hints: add `tagpr:minor` / `tagpr:major` (or `minor` / `major` on merged PRs) before merging the release PR. Edit the version files in the release PR to override the proposed version.

### Release artifacts

[`.github/workflows/build-extension.yml`](.github/workflows/build-extension.yml):

| Trigger | What it does |
|---------|----------------|
| Push to `main` | Build + Actions artifact **`easy-split-extension`** (90 days) |
| Tag `v*` | Build + upload zips to that GitHub Release (for App-token / manual tags) |
| `workflow_dispatch` | Same; optional `release_tag` input re-uploads assets without re-tagging |

Tags created with the default `GITHUB_TOKEN` do **not** start other workflows; tagpr attaches assets in the same job after tagging. A separate tag-triggered upload needs a [GitHub App installation token](https://github.com/Songmu/tagpr/blob/main/docs/guides/tag-and-release.md) (optional).

**One-time repo setting:** Settings → Actions → General → Workflow permissions → enable **Allow GitHub Actions to create and approve pull requests** (required for tagpr + `GITHUB_TOKEN`).

## Requirements

| Item | Value |
|------|--------|
| Browser | Google Chrome **155** or newer |
| Manifest | V3 |
| Permissions | `notifications`, `tabs`, `scripting` |
| Host access | `<all_urls>` (title cue on split panes) |

Split orientation (side-by-side vs stacked) follows Chrome’s default; extensions cannot set it via API.

Extensions cannot restyle Chrome’s native Split View chrome borders. Easy Split instead marks the **focused split pane** with a tab-scoped toolbar badge and a temporary title prefix (`◀` / `◀ ` for the lower-index pane ≈ left, `▶` / `▶ ` for the higher-index pane ≈ right), then restores the original title when that pane loses focus or leaves the split (`chrome://` and similar pages get the badge only). Side is inferred from tab strip `index` among tabs that share `splitViewId` (no dedicated left/right API; Chrome’s default layout is side-by-side).

This extension does **not** use `chrome.debugger`. The tab picker lists favicon, title, and URL; it does not capture page screenshots.

## How to use

### Tab picker (toolbar or Alt+Shift+P)

1. Click the **Easy Split** toolbar icon, or press **Alt+Shift+P** (customize under `chrome://extensions/shortcuts`).
2. The popup lists eligible tabs in the current window (same pin state and tab group; not already split). The next tab (`index + 1`) is marked **Next** and stays first; the rest are ordered by most recently accessed.
3. Type in the filter to match title, host, or path. Use **↑** / **↓** to move, **Enter** to split, and **Esc** to close.
4. **Click** a candidate to move it beside the active tab (when needed) and call `createSplit`. A single remaining neighbor is listed, not split automatically.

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

### Dependency updates (Renovate)

[`renovate.json5`](renovate.json5) configures [Mend Renovate](https://docs.renovatebot.com/) (`config:best-practices`, weekly schedule, npm non-major grouping). Updates wait **7 days** after release (`minimumReleaseAge`) before PRs are opened.

**One-time setup:** install the [Renovate GitHub App](https://github.com/apps/renovate) on this repository (select `michimani/easy-split`). Config alone does not run updates until the app is installed.

## License

[MIT](LICENSE)

## Author

[michimani](https://github.com/michimani)
