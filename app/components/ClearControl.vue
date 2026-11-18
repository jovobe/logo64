<script setup lang="ts">
import type { AppSettings } from '#shared/types/settings'
import { DEFAULT_BRIGHTNESS, MAX_BRIGHTNESS, MIN_BRIGHTNESS } from '../utils/brightness'

const toast = useToast()
const { data: settings } = await useAppSettings()

function errorMessage(error: unknown, fallback: string) {
  return (error as { data?: { message?: string } })?.data?.message
    || (error as { message?: string })?.message
    || fallback
}

const clearing = ref(false)

async function clearDisplay() {
  clearing.value = true
  try {
    await $fetch('/api/pixoo/clear', { method: 'POST' })
    toast.add({ title: 'Display cleared', color: 'success' })
  } catch (error: unknown) {
    toast.add({ title: 'Failed to clear display', description: errorMessage(error, 'Unknown error'), color: 'error' })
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
    const result = await $fetch<AppSettings & { deviceError?: string }>('/api/settings', {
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
    toast.add({ title: 'Failed to save Clock Brightness', description: errorMessage(error, 'Unknown error'), color: 'error' })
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
        <div class="w-64 p-4 space-y-2">
          <div class="flex items-center justify-between">
            <label class="text-sm font-medium text-highlighted">Clock Brightness</label>
            <span class="font-mono text-xs text-muted">{{ clockBrightness }}%</span>
          </div>
          <USlider
            v-model="clockBrightness"
            :min="MIN_BRIGHTNESS"
            :max="MAX_BRIGHTNESS"
            :step="1"
            aria-label="Clock Brightness"
            @change="saveClockBrightness"
          />
          <p class="text-xs text-muted">
            The display's backlight whenever it is cleared to the clock.
          </p>
        </div>
      </template>
    </UPopover>
  </UFieldGroup>
</template>
