# Contributing

Thanks for your interest! Bug reports, ideas and pull requests are welcome.

## Before you start

- For anything bigger than a small fix, please open an issue first so we can agree
  on the approach before you spend time on it.
- Issues are triaged with these labels: `needs-triage`, `needs-info`,
  `ready-for-agent`, `ready-for-human` and `wontfix`. An issue labelled
  `ready-for-agent` or `ready-for-human` is specified well enough to pick up.

## Development setup

See [Development](README.md#development) in the README. In short:

```bash
bun install
cp .env.example .env   # set PIXOO_IP
bun dev
```

A real Pixoo64 is only needed to try things by hand. The test suite talks to a
fake device (`test/support/fakePixoo.ts`).

## Pull requests

- Keep each pull request focused on one change.
- Add or update tests for behaviour changes. Unit tests sit next to the code
  (`*.test.ts`); end-to-end tests live in `test/`.
- Make sure these pass locally; CI runs the same checks on every pull request:

  ```bash
  bun run lint
  bun run typecheck
  bun run test
  ```

- Use the domain terms from [GLOSSARY.md](GLOSSARY.md) (Company, Logo, Show,
  Clear, Try, On Display, …) in code, UI text and commit messages.
- Update the README when you change configuration or user-visible behaviour.
- Fill in the `## Release notes` section of the pull request template.

## Releases and versions

logo64 follows [semantic versioning](https://semver.org). Every merged pull
request is released right away as the next version, and its `## Release notes`
become the [GitHub Release](https://github.com/jovobe/logo64/releases) text.

A maintainer gives each pull request one label that decides the version bump:

| Label           | When                                                                                          |
| --------------- | --------------------------------------------------------------------------------------------- |
| `release:major` | People running logo64 have to act: a new required or renamed setting, an irreversible data change |
| `release:minor` | A new feature or optional setting                                                             |
| `release:patch` | Anything else that changes the app: fixes, refactors, styling, dependencies                   |
| `release:none`  | Only docs, `.claude/`, `.github/` or top-level Markdown files                                  |

You don't need to set it yourself (contributors from forks can't); the
"Release label" check stays red until a maintainer has.

## Working with coding agents

This repo is set up for AI coding agents (e.g. Claude Code), and you are welcome
to use the same workflow:

- [CLAUDE.md](CLAUDE.md) and [docs/agents/](docs/agents/) describe the issue
  tracker, triage labels and domain docs for agents.
- [skills-lock.json](skills-lock.json) pins the agent skills used here, from
  [mattpocock/skills](https://github.com/mattpocock/skills). Its README
  explains how to install them.

You remain responsible for any code you submit, however it was written: please
review and test it as if you had written it by hand.

## License

By contributing, you agree that your contributions are dual licensed under the
MIT and Apache-2.0 licenses, as described in the [README](README.md#license).
