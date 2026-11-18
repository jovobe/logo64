/** The device requests a Try session makes. */
export interface TryDevice<Draft> {
  /** Show an unsaved draft. */
  try(draft: Draft): Promise<unknown>
  /** Put back what was On Display before the Try began. */
  cancel(): Promise<unknown>
  /** Show a saved Company. */
  show(companyId: string): Promise<unknown>
}

/**
 * One form's Try session: whether it put a Try on the device, and how that
 * Try ends. `cancel()` restores the display, `keep(companyId)` Shows the saved
 * Company; whichever comes first ends the session, and later calls do nothing.
 *
 * A Try still in flight when the session ends is waited for, so a form closed
 * mid-Try still restores the display once that Try lands.
 */
export function createTrySession<Draft>(device: TryDevice<Draft>) {
  let tried = false
  let ended = false
  let pending: Promise<unknown> = Promise.resolve()

  /** Show the draft. Rejects with the device request's error. */
  function tryDraft(draft: Draft): Promise<void> {
    const request = device.try(draft).then(() => {
      tried = true
    })
    // Ending the session waits for this Try, whether it lands or fails.
    pending = Promise.all([pending, request.catch(() => {})])
    return request
  }

  async function end(request: () => Promise<unknown>): Promise<void> {
    if (ended) return
    ended = true
    await pending
    if (tried) await request()
  }

  return {
    tryDraft,
    /** End the session by restoring the display, if it Tried. Rejects with the device request's error. */
    cancel: () => end(() => device.cancel()),
    /** End the session by Showing the saved Company, if it Tried. Rejects with the device request's error. */
    keep: (companyId: string) => end(() => device.show(companyId))
  }
}
