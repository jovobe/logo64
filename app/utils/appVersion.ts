const REPO_URL = 'https://github.com/jovobe/logo64'

export interface AppVersion {
  /** What the footer shows: `v1.2.3`, `sha-<sha>` or `dev`. */
  label: string
  /** The GitHub Release or commit the version comes from; absent for `dev`. */
  url?: string
}

/**
 * How the footer presents the running version, from the image's APP_VERSION:
 * a release version (`1.2.3`), an unreleased build (`sha-<full sha>`), or `dev`.
 */
export function appVersion(raw: string): AppVersion {
  const version = raw.trim()
  if (/^\d+\.\d+\.\d+$/.test(version)) {
    return { label: `v${version}`, url: `${REPO_URL}/releases/tag/v${version}` }
  }
  const sha = /^sha-([0-9a-f]{7,40})$/.exec(version)?.[1]
  if (sha) return { label: `sha-${sha.slice(0, 7)}`, url: `${REPO_URL}/commit/${sha}` }
  return { label: version || 'dev' }
}
