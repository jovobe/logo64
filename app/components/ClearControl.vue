<script setup lang="ts">
import type { AppSettings } from '#shared/types/settings'
import type { WithDeviceError } from '#shared/types/company'
import { DEFAULT_BRIGHTNESS } from '../utils/brightness'

const toast = useToast()
const { data: settings } = await useAppSettings()

const clearing = ref(false)

async function clearDisplay() {
  clearing.value = true
  try {
    await $fetch('/api/pixoo/clear', { method: 'POST' })
    toast.add({ title: 'Display cleared', color: 'success' })
  } catch (error: unknown) {
    toast.add({ title: 'Failed to clear display', description: fetchErrorMessage(error, 'Unknown error'), color: 'error' })
  } finally {
    clearing.value = false
    refreshAppSettings()
  }
}

// Follows the saved value, but holds the slider position while dragging.
const clockBrightness = ref(settings.value?.clockBrightness ?? DEFAULT_BRIGHTNESS)
watch(() => settings.value?.clockBrightness, (saved) => {
  if (saved !== undefined) clockBrightness.value = saved
})

/** Save on slider release. While the clock is On Display the server also applies it. */
async function saveClockBrightness() {
  // A keyboard commit fires before the slider's v-model updates; let it land first.
  await nextTick()
  try {
    const result = await $fetch<WithDeviceError<AppSettings>>('/api/settings', {
      method: 'PUT',
      body: { clockBrightness: clockBrightness.value }
    })
    if (result.deviceError) {
      toast.add({
        title: 'Clock Brightness saved, but the display did not update',
        description: result.deviceError,
        color: 'warning'
      })
    }
  } catch (error: unknown) {
    toast.add({ title: 'Failed to save Clock Brightness', description: fetchErrorMessage(error, 'Unknown error'), color: 'error' })
  } finally {
    refreshAppSettings()
  }
}
</script>

<template>
  <UFieldGroup>
    <UTooltip text="Clear display">
      <UButton
        icon="i-lucide-monitor-x"
        color="neutral"
        variant="ghost"
        :loading="clearing"
        aria-label="Clear display"
        @click="clearDisplay"
      />
    </UTooltip>

    <UPopover>
      <UButton
        icon="i-lucide-chevron-down"
        color="neutral"
        variant="ghost"
        aria-label="Clock Brightness"
      />

      <template #content>
        <BrightnessField
          v-model="clockBrightness"
          class="w-64 p-4"
          label="Clock Brightness"
          hint="The display's backlight whenever it is cleared to the clock."
          @change="saveClockBrightness"
        />
      </template>
    </UPopover>
  </UFieldGroup>
</template>
