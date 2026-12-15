# Required status checks (branch protection)

This repo cannot set branch protection via the GitHub API from the agent (admin permission required). Configure it once in the GitHub UI.

## Recommended (single check)

1. Open **Settings → Branches → Add/Edit branch protection rule** for `main`.
2. Enable **Require status checks to pass before merging**.
3. Enable **Require branches to be up to date before merging** (optional but recommended).
4. Search and select this required check:

| Check name | Workflow | Job |
|------------|----------|-----|
| **`CI`** | `.github/workflows/ci.yml` (`CI`) | Aggregate job `ci` (`name: CI`) |

After the first successful run of the `CI` workflow on a PR, the check appears in the search box.

## Optional (stricter — require each gate)

If you prefer separate required checks instead of (or in addition to) the aggregate:

| Check name | What it runs |
|------------|----------------|
| **`Lint`** | `npm ci` → `npm run fmt:check` → `npm run lint` |
| **`Typecheck`** | `npm ci` → `npm run typecheck` |
| **`Build`** | `npm ci` → `npm run build` → package zip + upload artifact |

Do **not** require `Build extension`, `tagpr`, or other release jobs for PR merge gates. Packaging lives in `.github/workflows/build-extension.yml`; version tags and GitHub Releases are owned by `.github/workflows/tagpr.yml`.

## Local equivalents

```bash
npm ci
npm run fmt:check
npm run lint
npm run typecheck
npm run build
npm run package
```
