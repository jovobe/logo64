<script setup lang="ts">
import { MAX_BRIGHTNESS, MIN_BRIGHTNESS } from '../utils/brightness'

const brightness = defineModel<number>({ required: true })
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center justify-between">
      <label class="text-sm font-medium text-highlighted">Brightness</label>
      <span class="font-mono text-xs text-muted">{{ brightness }}%</span>
    </div>
    <USlider
      v-model="brightness"
      :min="MIN_BRIGHTNESS"
      :max="MAX_BRIGHTNESS"
      :step="1"
      aria-label="Brightness"
    />
    <p class="text-xs text-muted">
      The display's backlight while this company is shown. The logo itself is not changed.
    </p>
  </div>
</template>
