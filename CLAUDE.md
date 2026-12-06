## Agent skills

### Issue tracker

Issues live in GitHub Issues for `jovobe/logo64` (via the `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Default vocabulary: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` and `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Releases

Every change goes through a PR; never push to `main` directly. Merging a PR releases it as the next version, computed from the PR's label.

Each PR carries exactly one `release:*` label (checked by `.github/workflows/release-label.yml`):

- `release:major`: anyone running logo64 has to act. A new required or renamed environment variable, a data change that can't be rolled back by deploying the previous image, a dropped image platform.
- `release:minor`: a new capability someone can see or use. A feature in the UI, a new optional setting.
- `release:patch`: everything else that changes the image (fixes, refactors, styling, dependencies).
- `release:none`: only `docs/`, `.claude/`, `.github/` or top-level `*.md` files change.

Each PR body has a `## Release notes` section written for the people running logo64: what changed, and anything they have to do.

How the workflows turn a merged PR into a version, and how to fix a wrong label after merge: `docs/agents/releasing.md`.
