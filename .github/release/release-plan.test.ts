import { describe, expect, test } from 'bun:test'
import { checkPullRequest, planRelease, type MergedPullRequest } from './release-plan'

describe('checkPullRequest', () => {
  test('fails when the PR carries no release label', () => {
    const result = checkPullRequest({ labels: ['needs-triage'], changedFiles: ['server/a.ts'] })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('no release:* label')
  })

  test.each(['release:major', 'release:minor', 'release:patch'])(
    'passes with exactly one %s label on image changes',
    (label) => {
      const result = checkPullRequest({ labels: ['bug', label], changedFiles: ['server/a.ts', 'app/b.vue'] })
      expect(result.ok).toBe(true)
      expect(result.message).toContain(label)
    }
  )

  test('fails when the PR carries two release labels', () => {
    const result = checkPullRequest({
      labels: ['release:minor', 'release:patch'],
      changedFiles: ['server/a.ts']
    })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('release:minor')
    expect(result.message).toContain('release:patch')
    expect(result.message).toContain('exactly one')
  })

  test('fails on an unknown release:* label', () => {
    const result = checkPullRequest({ labels: ['release:huge'], changedFiles: ['server/a.ts'] })
    expect(result.ok).toBe(false)
    expect(result.message).toContain('release:huge')
    expect(result.message).toContain('release:major, release:minor, release:patch, release:none')
  })

  test('passes release:none when every file is docs, agent config, CI or top-level Markdown', () => {
    const result = checkPullRequest({
      labels: ['release:none'],
      changedFiles: [
        'docs/agents/releasing.md',
        'docs/adr/0001-x.md',
        '.claude/skills/tdd/SKILL.md',
        '.github/workflows/image.yml',
        '.github/release/release-plan.ts',
        'CLAUDE.md',
        'README.md'
      ]
    })
    expect(result).toEqual({ ok: true, message: 'Release label release:none is valid.' })
  })

  test.each([
    ['an image source file', 'server/utils/pixooClient.ts'],
    ['nested Markdown outside docs/', 'server/README.md'],
    ['a top-level non-Markdown file', 'package.json'],
    ['a file whose name only starts like an allowed dir', 'docs-old/notes.md'],
    ['a top-level file with .md inside its name', 'CLAUDE.md.bak']
  ])('fails release:none when the PR touches %s', (_, file) => {
    const result = checkPullRequest({
      labels: ['release:none'],
      changedFiles: ['docs/x.md', file]
    })
    expect(result.ok).toBe(false)
    expect(result.message).toContain(file)
    expect(result.message).not.toContain('docs/x.md')
  })
})

const SHA = '0123456789abcdef0123456789abcdef01234567'
const ATTRIBUTION = '🤖 Generated with [Claude Code](https://claude.com/claude-code)'

function pr(overrides: Partial<MergedPullRequest> = {}): MergedPullRequest {
  return {
    number: 70,
    title: 'Add Clock Brightness',
    body: '## Release notes\n\nClear now applies its own Clock Brightness.\n',
    labels: ['release:minor'],
    url: 'https://github.com/jovobe/logo64/pull/70',
    mergeCommitSha: SHA,
    ...overrides
  }
}

describe('planRelease', () => {
  test('a minor PR on top of v1.0.0 releases 1.1.0', () => {
    const plan = planRelease({ latestTag: 'v1.0.0', prs: [pr()], sha: SHA })
    expect(plan).toEqual({
      release: true,
      version: '1.1.0',
      gitTag: 'v1.1.0',
      imageTags: ['1.1.0', '1.1', '1', 'latest', `sha-${SHA}`],
      versionLabel: '1.1.0',
      body:
        'Clear now applies its own Clock Brightness.\n\n'
        + 'PR [#70](https://github.com/jovobe/logo64/pull/70): Add Clock Brightness',
      warnings: []
    })
  })

  test.each([
    ['v1.0.0', 'release:major', '2.0.0', '2.0', '2'],
    ['v1.0.0', 'release:minor', '1.1.0', '1.1', '1'],
    ['v1.0.0', 'release:patch', '1.0.1', '1.0', '1'],
    ['v2.3.4', 'release:major', '3.0.0', '3.0', '3'],
    ['v2.3.4', 'release:minor', '2.4.0', '2.4', '2'],
    ['v2.3.4', 'release:patch', '2.3.5', '2.3', '2'],
    ['v1.9.9', 'release:minor', '1.10.0', '1.10', '1']
  ])('%s with %s releases %s', (latestTag, label, version, minorTag, majorTag) => {
    const plan = planRelease({ latestTag, prs: [pr({ labels: ['enhancement', label] })], sha: SHA })
    expect(plan.release).toBe(true)
    if (!plan.release) return
    expect(plan.version).toBe(version)
    expect(plan.gitTag).toBe(`v${version}`)
    expect(plan.versionLabel).toBe(version)
    expect(plan.imageTags).toEqual([version, minorTag, majorTag, 'latest', `sha-${SHA}`])
    expect(plan.warnings).toEqual([])
  })

  test.each([
    ['release:major', '1.0.0'],
    ['release:minor', '0.1.0'],
    ['release:patch', '0.0.1']
  ])('without a previous tag, %s releases %s', (label, version) => {
    const plan = planRelease({ latestTag: null, prs: [pr({ labels: [label] })], sha: SHA })
    expect(plan.release && plan.version).toBe(version)
  })

  test('release:none builds latest and sha without a release, labelled as the previous version', () => {
    const plan = planRelease({ latestTag: 'v1.4.2', prs: [pr({ labels: ['release:none'] })], sha: SHA })
    expect(plan).toEqual({
      release: false,
      imageTags: ['latest', `sha-${SHA}`],
      versionLabel: '1.4.2',
      warnings: []
    })
  })

  test('release:none before any tag labels the image with its commit', () => {
    const plan = planRelease({ latestTag: null, prs: [pr({ labels: ['release:none'] })], sha: SHA })
    expect(plan.versionLabel).toBe(`sha-${SHA}`)
  })

  test('a direct push builds latest and sha without a release and warns', () => {
    const plan = planRelease({ latestTag: 'v1.4.2', prs: [], sha: SHA })
    expect(plan.release).toBe(false)
    expect(plan.imageTags).toEqual(['latest', `sha-${SHA}`])
    expect(plan.versionLabel).toBe(`sha-${SHA}`)
    expect(plan.warnings).toHaveLength(1)
    expect(plan.warnings[0]).toContain('direct push')
    expect(plan.warnings[0]).toContain(SHA)
  })

  test.each([
    ['no release label', ['bug'], 'no release:* label'],
    ['two release labels', ['release:minor', 'release:major'], 'exactly one'],
    ['an unknown release label', ['release:huge'], 'release:huge']
  ])('a PR with %s releases a patch with a warning in the body', (_, labels, problem) => {
    const plan = planRelease({ latestTag: 'v1.4.2', prs: [pr({ labels })], sha: SHA })
    expect(plan.release).toBe(true)
    if (!plan.release) return
    expect(plan.version).toBe('1.4.3')
    expect(plan.warnings).toHaveLength(1)
    expect(plan.warnings[0]).toContain(problem)
    expect(plan.warnings[0]).toContain('PR #70')
    expect(plan.warnings[0]).toContain('patch')
    expect(plan.body.startsWith('> [!WARNING]\n> ')).toBe(true)
    expect(plan.body).toContain(plan.warnings[0]!)
  })

  test('the release notes stop at the next section and keep their own sub-headings', () => {
    const body = [
      '## Summary',
      'Internal details.',
      '',
      '## Release notes',
      '',
      'The clock face gets its own brightness.',
      '',
      '### What you have to do',
      '',
      'Nothing.',
      '',
      '## Test plan',
      '- [x] bun test'
    ].join('\n')
    const plan = planRelease({ latestTag: 'v1.0.0', prs: [pr({ body })], sha: SHA })
    expect(plan.release && plan.body).toBe(
      'The clock face gets its own brightness.\n\n### What you have to do\n\nNothing.\n\n'
      + 'PR [#70](https://github.com/jovobe/logo64/pull/70): Add Clock Brightness'
    )
  })

  test.each([
    ['missing', 'Adds Clock Brightness.\n\n## Test plan\n- bun test'],
    ['empty', '## Release notes\n\n## Test plan\n- bun test'],
    ['only a template comment', '## Release notes\n<!-- what changed for the operator -->\n'],
    ['an empty body', ''],
    ['only the Claude Code attribution', `## Release notes\n\n${ATTRIBUTION}\n`]
  ])('falls back to the PR title when the release notes section is %s', (_, body) => {
    const plan = planRelease({ latestTag: 'v1.0.0', prs: [pr({ body })], sha: SHA })
    expect(plan.release && plan.body).toBe(
      'Add Clock Brightness\n\nPR [#70](https://github.com/jovobe/logo64/pull/70): Add Clock Brightness'
    )
  })

  test.each([
    ['directly after the notes', `## Release notes\n\nThe clock face gets its own brightness.\n${ATTRIBUTION}`],
    ['after a blank line', `## Release notes\n\nThe clock face gets its own brightness.\n\n${ATTRIBUTION}\n`],
    ['with blank lines around it', `## Release notes\n\nThe clock face gets its own brightness.\n\n\n${ATTRIBUTION}\n\n\n`],
    ['with Windows line endings', `## Release notes\r\n\r\nThe clock face gets its own brightness.\r\n\r\n${ATTRIBUTION}\r\n`]
  ])('the release notes leave out a trailing Claude Code attribution %s', (_, body) => {
    const plan = planRelease({ latestTag: 'v1.0.0', prs: [pr({ body })], sha: SHA })
    expect(plan.release && plan.body).toBe(
      'The clock face gets its own brightness.\n\nPR [#70](https://github.com/jovobe/logo64/pull/70): Add Clock Brightness'
    )
  })

  test('the release notes keep a Claude Code attribution that is not their last line', () => {
    const body = `## Release notes\n\nThe clock face gets its own brightness.\n\n${ATTRIBUTION}\n\nNothing to do.\n`
    const plan = planRelease({ latestTag: 'v1.0.0', prs: [pr({ body })], sha: SHA })
    expect(plan.release && plan.body).toBe(
      `The clock face gets its own brightness.\n\n${ATTRIBUTION}\n\nNothing to do.\n\n`
      + 'PR [#70](https://github.com/jovobe/logo64/pull/70): Add Clock Brightness'
    )
  })

  test('rejects a latest tag that is not vMAJOR.MINOR.PATCH', () => {
    expect(() => planRelease({ latestTag: 'v1.0', prs: [pr()], sha: SHA })).toThrow('v1.0')
  })

  test('a commit that already carries a version tag rebuilds under that version without a new release', () => {
    const plan = planRelease({ latestTag: 'v1.5.0', commitTag: 'v1.4.3', prs: [pr()], sha: SHA })
    expect(plan.release).toBe(false)
    expect(plan.imageTags).toEqual(['1.4.3', '1.4', '1', 'latest', `sha-${SHA}`])
    expect(plan.versionLabel).toBe('1.4.3')
    expect(plan.warnings).toHaveLength(1)
    expect(plan.warnings[0]).toContain('already released as v1.4.3')
  })

  describe('several PRs merged since the latest tag (a queued run was cancelled)', () => {
    const EARLIER = '1111111111111111111111111111111111111111'
    const earlier = (overrides: Partial<MergedPullRequest> = {}) =>
      pr({
        number: 68,
        title: 'Fix the border preview',
        body: '## Release notes\n\nThe border preview matches the device again.\n',
        labels: ['release:patch'],
        url: 'https://github.com/jovobe/logo64/pull/68',
        mergeCommitSha: EARLIER,
        ...overrides
      })

    test('releases them together under the highest bump, with every PR\'s notes in merge order', () => {
      const plan = planRelease({ latestTag: 'v1.0.0', prs: [earlier(), pr()], sha: SHA })
      expect(plan.release && plan.version).toBe('1.1.0')
      expect(plan.release && plan.body).toBe(
        'The border preview matches the device again.\n\n'
        + 'PR [#68](https://github.com/jovobe/logo64/pull/68): Fix the border preview\n\n'
        + '---\n\n'
        + 'Clear now applies its own Clock Brightness.\n\n'
        + 'PR [#70](https://github.com/jovobe/logo64/pull/70): Add Clock Brightness'
      )
      expect(plan.warnings).toEqual([])
    })

    test('an earlier major PR is not hidden by a later patch PR', () => {
      const plan = planRelease({
        latestTag: 'v1.4.2',
        prs: [earlier({ labels: ['release:major'] }), pr({ labels: ['release:patch'] })],
        sha: SHA
      })
      expect(plan.release && plan.version).toBe('2.0.0')
    })

    test('release:none PRs add neither a bump nor notes', () => {
      const plan = planRelease({
        latestTag: 'v1.0.0',
        prs: [earlier({ labels: ['release:none'] }), pr({ labels: ['release:patch'] })],
        sha: SHA
      })
      expect(plan.release && plan.version).toBe('1.0.1')
      expect(plan.release && plan.body).not.toContain('#68')
    })

    test('only release:none PRs build without a release', () => {
      const plan = planRelease({
        latestTag: 'v1.0.0',
        prs: [earlier({ labels: ['release:none'] }), pr({ labels: ['release:none'] })],
        sha: SHA
      })
      expect(plan.release).toBe(false)
      expect(plan.versionLabel).toBe('1.0.0')
    })

    test('an earlier PR without a valid label counts as a patch and is warned about', () => {
      const plan = planRelease({
        latestTag: 'v1.0.0',
        prs: [earlier({ labels: [] }), pr({ labels: ['release:none'] })],
        sha: SHA
      })
      expect(plan.release && plan.version).toBe('1.0.1')
      expect(plan.warnings).toHaveLength(1)
      expect(plan.warnings[0]).toContain('PR #68')
    })

    test('a direct push on top of unreleased PRs releases those PRs and warns about the push', () => {
      const plan = planRelease({ latestTag: 'v1.0.0', prs: [earlier()], sha: SHA })
      expect(plan.release && plan.version).toBe('1.0.1')
      expect(plan.release && plan.body).toContain('#68')
      expect(plan.warnings).toHaveLength(1)
      expect(plan.warnings[0]).toContain('direct push')
    })
  })
})
