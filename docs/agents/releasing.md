# Releasing

How a merged PR becomes a version. The rules agents follow (one `release:*` label, a `## Release notes` section) are in the "Releases" section of `CLAUDE.md`; this file explains the machinery behind them. The machinery is copied from `jovobe/software-hub`; fixes to one likely apply to the other.

Here "release" means the GitHub Release and "tag" the `vX.Y.Z` git tag.

## Where the version lives

Only in git tags `vX.Y.Z`. There is no version in `package.json` and CI never commits to `main`. The next version is the highest `v*` tag (by semver, not by date) bumped by the highest label among the PRs merged since it (usually just the one this push merged). Before the first tag the base is `0.0.0`, so the first `release:major` PR becomes `v1.0.0`.

The running app shows its version in the footer: the image workflow passes it as the `APP_VERSION` build argument, which the Dockerfile's last stage turns into `NUXT_PUBLIC_APP_VERSION` (`runtimeConfig.public.appVersion`, `dev` outside the image). `app/utils/appVersion.ts` formats it and links the GitHub Release or commit.

## The pieces

- **`.github/release/release-plan.ts`**: the only place release decisions are made. Two pure functions sharing one label parser:
  - `checkPullRequest({ labels, changedFiles })`: the PR-side verdict. Exactly one `release:*` label, and `release:none` only when every file is under `docs/`, `.claude/`, `.github/` or is a top-level `*.md`.
  - `planRelease({ latestTag, commitTag, prs, sha })`: the merge-side plan. Either a release (version, git tag, image tags, version label, release body) or no release (image tags and version label only), plus warnings.
  - Tests are in `release-plan.test.ts` next to it. They use bun's test runner, and vitest excludes `.github/`, so run them with `bun test ./.github`; `ci.yml` does.
- **`.github/release/check-pr.ts`** and **`.github/release/plan-release.ts`**: thin CLIs over the two functions. Each reads its facts as JSON on stdin; `plan-release.ts` writes step outputs (including the release body as `notes`) to `$GITHUB_OUTPUT`. Run either locally by piping JSON in (examples at the top of each file). Both print GitHub annotations through `annotation.ts`.
- **`.github/release/tsconfig.json`**: `nuxt typecheck` doesn't cover these scripts, so `ci.yml` checks them with `bunx tsc -p .github/release`.
- **`.github/workflows/ci.yml`**: lint, typecheck and tests, on every PR and as the first job of every image run.
- **`.github/workflows/release-label.yml`**: the PR label check. Runs on `opened`, `synchronize`, `reopened`, `labeled`, `unlabeled`, so fixing a label turns it green without a push. Contributors from forks can't set labels, so a maintainer does; until then the check is red.
- **`.github/workflows/image.yml`**: on a push to `main`, builds the image for `linux/amd64` and `linux/arm64` and releases (below). Pull requests never build an image: the arm64 build runs under emulation and takes about 20 minutes.
- **`.github/workflows/retag-image.yml`**: manual `workflow_dispatch` that points an existing GHCR image at `X.Y.Z`, `X.Y` and `X` without rebuilding. Only for repairing image tags by hand.
- **`renovate.json`**: Renovate PRs get `release:patch`, except GitHub Actions updates, which come in their own PR with `release:none`.

## What a push to `main` does

The whole run sits in the `release-main` concurrency group, never cancelled in progress, so runs on `main` go one at a time in push order: quick consecutive merges see each other's tags, get consecutive versions, and can't overtake each other.

1. **ci**: the reusable `ci.yml`.
2. **image** (read-only repo access):
   1. Collect facts: the `v*` tags from `git ls-remote`, the highest one and any already on the pushed commit, and every PR merged since the latest tag, oldest first (for each commit on `main`'s first-parent line since the tag, the merged PR whose merge commit it is).
   2. `plan-release.ts` turns them into the plan.
   3. Build and push the image with the plan's tags, `org.opencontainers.image.version` set to the plan's version label, and the same value as `APP_VERSION`.
3. **release**, only when the plan releases, and the only job with `contents: write`: after the push, `gh release create vX.Y.Z --target <sha>` with the plan's notes, which creates the tag and the GitHub Release together. It runs inside this workflow because a tag pushed with the workflow token doesn't start another workflow.

There is no deploy job: deployments pull `ghcr.io/jovobe/logo64` by tag on their own schedule.

What the plan decides:

| Push                                     | Release | Image tags                                 | Version label  |
| ---------------------------------------- | ------- | ------------------------------------------ | -------------- |
| PR with `release:major`/`minor`/`patch`  | next    | `X.Y.Z`, `X.Y`, `X`, `latest`, `sha-<sha>` | `X.Y.Z`        |
| PR with no, two or an unknown label      | patch, with a warning at the top of the notes | as above              | `X.Y.Z`        |
| PR with `release:none`                   | none    | `latest`, `sha-<sha>`                      | latest version |
| Direct push (no merged PR), logs a warning | none  | `latest`, `sha-<sha>`                      | `sha-<sha>`    |
| Commit already tagged (re-run, manual dispatch on `main`) | none | its version tags, `latest`, `sha-<sha>` | its version |

The release body is the PR's `## Release notes` section (up to the next `#` or `##` heading, HTML comments removed, and without a trailing "🤖 Generated with" attribution line), or the PR title when that section is missing or empty, followed by `PR [#n](url): <title>`.

## Changes that start no run

A push to `main` whose files are all under `docs/`, `.claude/` or `.github/`, or are top-level `*.md` (the files `release:none` allows), doesn't start `image.yml`. The path filter in `image.yml` must match `NONE_DIRS` in `release-plan.ts`. Exceptions that still run: changes to `image.yml`, `ci.yml` or `.github/release/`, so a broken workflow or plan shows on this merge, not on the next real release.

A docs-only PR with a real bump label is therefore not released when it merges: its Release comes with the next run on `main`, which plans from every PR merged since the latest tag. To release it right away, run `image.yml` on `main` by hand (`workflow_dispatch`, which has no path filter).

## Fixing things after a merge

There is no re-release and no renumbering: versions only move forward, and the next PR continues from the highest tag.

- **Wrong or missing label merged**: the release already happened (a missing label gave a patch). If the bump was too small, give the next PR the bump that covers both; if notes are wrong, edit the GitHub Release text by hand (`gh release edit vX.Y.Z --notes-file …`). Don't delete tags that an image was pushed under.
- **The build or push failed**: no tag or Release was created. Fix forward with a new PR, or re-run the failed run while it is still the newest on `main`; it computes the same version because the tag doesn't exist yet.
- **The release job failed after the push**: the image carries the version tags but there is no git tag. Re-run the run while it is still the newest on `main`.
- **Never re-run an older `main` run once a newer one has finished.** It would push `latest` back to older code and release that PR on top of the newer tag.
- **Several merges at once**: GitHub keeps only one pending run per concurrency group, so a waiting run can be cancelled before it starts. Nothing is lost: the next run plans from every PR merged since the latest tag. Don't re-run the cancelled run.
- **Image tags need repairing**: run the "Retag image" workflow with the `sha-<sha>` source tag and the version.
