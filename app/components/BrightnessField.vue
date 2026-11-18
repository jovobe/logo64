<script setup lang="ts">
import { MAX_BRIGHTNESS, MIN_BRIGHTNESS } from '../utils/brightness'

withDefaults(defineProps<{ label?: string, hint?: string }>(), {
  label: 'Brightness',
  hint: 'The display\'s backlight while this company is shown. The logo itself is not changed.'
})
/** `change`: the slider was released or committed by keyboard. */
const emit = defineEmits<{ change: [] }>()
const brightness = defineModel<number>({ required: true })
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-center justify-between">
      <label class="text-sm font-medium text-highlighted">{{ label }}</label>
      <span class="font-mono text-xs text-muted">{{ brightness }}%</span>
    </div>
    <USlider
      v-model="brightness"
      :min="MIN_BRIGHTNESS"
      :max="MAX_BRIGHTNESS"
      :step="1"
      :aria-label="label"
      @change="emit('change')"
    />
    <p class="text-xs text-muted">
      {{ hint }}
    </p>
  </div>
</template>
