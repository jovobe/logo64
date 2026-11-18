<script setup lang="ts">
useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' }
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico' }
  ],
  htmlAttrs: {
    lang: 'en'
  }
})

const toast = useToast()
const clearing = ref(false)

async function clearDisplay() {
  clearing.value = true
  try {
    await $fetch('/api/pixoo/clear', { method: 'POST' })
    toast.add({ title: 'Display cleared', color: 'success' })
  } catch (error: unknown) {
    const msg = (error as { data?: { message?: string }, message?: string })?.data?.message
      || (error as { message?: string })?.message
      || 'Unknown error'
    toast.add({ title: 'Failed to clear display', description: msg, color: 'error' })
  } finally {
    clearing.value = false
    refreshAppSettings()
  }
}
</script>

<template>
  <UApp>
    <UHeader>
      <template #left>
        <NuxtLink to="/">
          <AppLogo class="w-auto h-6 shrink-0" />
        </NuxtLink>
      </template>

      <template #right>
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

        <UColorModeButton />
      </template>
    </UHeader>

    <UMain>
      <NuxtPage />
    </UMain>

    <USeparator icon="i-simple-icons-nuxtdotjs" />

    <UFooter>
      <template #left>
        <p class="text-sm text-muted">
          Pixoo Display Controller • © {{ new Date().getFullYear() }}
        </p>
      </template>
    </UFooter>
  </UApp>
</template>
