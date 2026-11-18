import { describe, expect, it } from 'vitest'
import { createTrySession } from './trySession'

/** A device whose requests are recorded and settle only when the test says so. */
function fakeDevice() {
  const calls: string[] = []
  let settleTry: { resolve: () => void, reject: (err: Error) => void } | undefined
  return {
    calls,
    /** Settle the in-flight Try. */
    tryLands: () => settleTry!.resolve(),
    tryFails: () => settleTry!.reject(new Error('Device error')),
    device: {
      try(draft: string) {
        calls.push(`try ${draft}`)
        return new Promise<void>((resolve, reject) => {
          settleTry = { resolve, reject }
        })
      },
      async cancel() {
        calls.push('cancel')
      },
      async show(companyId: string) {
        calls.push(`show ${companyId}`)
      }
    }
  }
}

/** Let pending promise callbacks run. */
const flush = () => new Promise(resolve => setTimeout(resolve, 0))

describe('Try session', () => {
  it('cancelling after a Try restores the display', async () => {
    const { calls, device, tryLands } = fakeDevice()
    const session = createTrySession(device)

    const tried = session.tryDraft('draft')
    tryLands()
    await tried
    await session.cancel()

    expect(calls).toEqual(['try draft', 'cancel'])
  })

  it('cancelling while a Try is in flight restores the display once that Try lands', async () => {
    const { calls, device, tryLands } = fakeDevice()
    const session = createTrySession(device)

    const tried = session.tryDraft('draft')
    const cancelled = session.cancel()
    await flush()
    expect(calls).toEqual(['try draft'])

    tryLands()
    await tried
    await cancelled

    expect(calls).toEqual(['try draft', 'cancel'])
  })

  it('cancelling while a Try is in flight sends nothing if that Try fails', async () => {
    const { calls, device, tryFails } = fakeDevice()
    const session = createTrySession(device)

    const tried = session.tryDraft('draft')
    const cancelled = session.cancel()
    tryFails()
    await expect(tried).rejects.toThrow('Device error')
    await cancelled

    expect(calls).toEqual(['try draft'])
  })

  it('cancelling without a Try sends nothing', async () => {
    const { calls, device } = fakeDevice()

    await createTrySession(device).cancel()

    expect(calls).toEqual([])
  })

  it('keeping after a Try Shows the saved Company instead of restoring', async () => {
    const { calls, device, tryLands } = fakeDevice()
    const session = createTrySession(device)

    const tried = session.tryDraft('draft')
    tryLands()
    await tried
    await session.keep('acme')
    await session.cancel()

    expect(calls).toEqual(['try draft', 'show acme'])
  })

  it('keeping while a Try is in flight Shows the saved Company once that Try lands', async () => {
    const { calls, device, tryLands } = fakeDevice()
    const session = createTrySession(device)

    const tried = session.tryDraft('draft')
    const kept = session.keep('acme')
    tryLands()
    await tried
    await kept

    expect(calls).toEqual(['try draft', 'show acme'])
  })

  it('keeping without a Try sends nothing', async () => {
    const { calls, device } = fakeDevice()

    await createTrySession(device).keep('acme')

    expect(calls).toEqual([])
  })
})
