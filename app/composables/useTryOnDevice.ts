import { createTrySession } from '../utils/trySession'

/** A form's draft as `POST /api/pixoo/try` takes it: JSON, or multipart with an uploaded `logo`. */
export type TryDraft = Record<string, unknown> | FormData

const device = {
  try: (draft: TryDraft) => $fetch('/api/pixoo/try', { method: 'POST', body: draft }),
  cancel: () => $fetch('/api/pixoo/try/cancel', { method: 'POST' }),
  show: (companyId: string) => $fetch('/api/pixoo/show', { method: 'POST', body: { companyId } })
}

/**
 * Try on device for one form: Show the unsaved draft without saving it.
 * Closing or saving the form winds down a Try this form session put on the device:
 * - `cancelTry()` (Cancel/close) restores what was On Display before the Try;
 * - `keepTry(companyId)` (after a successful Save) Shows the saved Company.
 * Both are no-ops when the session did not Try, and wait for a Try still in
 * flight. `reset()` starts a new session.
 */
export function useTryOnDevice() {
  const toast = useToast()
  const trying = ref(false)
  let session = createTrySession(device)

  function toastError(title: string, err: unknown) {
    toast.add({
      title,
      description: (err as { data?: { message?: string } })?.data?.message
        || (err as { message?: string })?.message,
      color: 'error'
    })
  }

  async function tryOnDevice(draft: TryDraft) {
    trying.value = true
    try {
      await session.tryDraft(draft)
    } catch (err: unknown) {
      toastError('Try on device failed', err)
    } finally {
      trying.value = false
      await refreshAppSettings()
    }
  }

  /** End the current session. It is captured synchronously, so a following `reset()` cannot lose it. */
  async function windDown(end: Promise<void>, failureTitle: string) {
    try {
      await end
    } catch (err: unknown) {
      toastError(failureTitle, err)
    } finally {
      await refreshAppSettings()
    }
  }

  function cancelTry() {
    return windDown(session.cancel(), 'Restoring the display failed')
  }

  function keepTry(companyId: string) {
    return windDown(session.keep(companyId), 'Showing the saved Company failed')
  }

  function reset() {
    session = createTrySession(device)
  }

  return { trying, tryOnDevice, cancelTry, keepTry, reset }
}
