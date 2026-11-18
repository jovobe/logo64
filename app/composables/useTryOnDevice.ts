/** A form's draft as `POST /api/pixoo/try` takes it: JSON, or multipart with an uploaded `logo`. */
export type TryDraft = Record<string, unknown> | FormData

/**
 * Try on device for one form: Show the unsaved draft without saving it.
 * `tried` records that this form session put a Try on the device, so closing
 * or saving the form can wind it down:
 * - `cancelTry()` (Cancel/close) restores what was On Display before the Try;
 * - `keepTry(companyId)` (after a successful Save) Shows the saved Company.
 * Both are no-ops when the session did not Try. `reset()` starts a new session.
 */
export function useTryOnDevice() {
  const toast = useToast()
  const trying = ref(false)
  const tried = ref(false)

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
      await $fetch('/api/pixoo/try', { method: 'POST', body: draft })
      tried.value = true
    } catch (err: unknown) {
      toastError('Try on device failed', err)
    } finally {
      trying.value = false
      await refreshAppSettings()
    }
  }

  /** End the session's Try by running `request`. Clears `tried` synchronously, so a following `reset()` cannot lose it. */
  async function windDown(request: () => Promise<unknown>, failureTitle: string) {
    if (!tried.value) return
    tried.value = false
    try {
      await request()
    } catch (err: unknown) {
      toastError(failureTitle, err)
    } finally {
      await refreshAppSettings()
    }
  }

  function cancelTry() {
    return windDown(() => $fetch('/api/pixoo/try/cancel', { method: 'POST' }), 'Restoring the display failed')
  }

  function keepTry(companyId: string) {
    return windDown(() => $fetch('/api/pixoo/show', { method: 'POST', body: { companyId } }), 'Showing the saved Company failed')
  }

  function reset() {
    tried.value = false
  }

  return { trying, tried, tryOnDevice, cancelTry, keepTry, reset }
}
