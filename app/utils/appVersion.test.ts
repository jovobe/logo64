import { describe, expect, it } from 'vitest'
import { appVersion } from './appVersion'

describe('appVersion', () => {
  it('shows a release version with a v and links its GitHub Release', () => {
    expect(appVersion('1.2.3')).toEqual({
      label: 'v1.2.3',
      url: 'https://github.com/jovobe/logo64/releases/tag/v1.2.3'
    })
  })

  it('shortens an unreleased sha build and links its commit', () => {
    const sha = '0137a7a2c1f0e8d9b6a5c4d3e2f1a0b9c8d7e6f5'
    expect(appVersion(`sha-${sha}`)).toEqual({
      label: 'sha-0137a7a',
      url: `https://github.com/jovobe/logo64/commit/${sha}`
    })
  })

  it('shows anything else as is, without a link', () => {
    expect(appVersion('dev')).toEqual({ label: 'dev' })
    expect(appVersion('  ')).toEqual({ label: 'dev' })
  })
})
