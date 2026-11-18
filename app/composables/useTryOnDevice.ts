/** A form's draft as `POST /api/pixoo/try` takes it: JSON, or multipart with an uploaded `logo`. */
export type TryDraft = Record<string, unknown> | FormData

/**
 * Try on device for one form: Show the unsaved draft without saving it.
 * `tried` records that this form session put a Try on the device, so closing
 * or saving the form can wind it down; `reset()` starts a new session.
 */
export function useTryOnDevice() {
  const toast = useToast()
  const trying = ref(false)
  const tried = ref(false)

  async function tryOnDevice(draft: TryDraft) {
    trying.value = true
    try {
      await $fetch('/api/pixoo/try', { method: 'POST', body: draft })
      tried.value = true
    } catch (err: unknown) {
      toast.add({
        title: 'Try on device failed',
        description: (err as { data?: { message?: string } })?.data?.message
          || (err as { message?: string })?.message,
        color: 'error'
      })
    } finally {
      trying.value = false
      await refreshAppSettings()
    }
  }

  function reset() {
    tried.value = false
  }

  return { trying, tried, tryOnDevice, reset }
}
