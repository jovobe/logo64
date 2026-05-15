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
    const msg = (error as { data?: { message?: string }; message?: string })?.data?.message
      || (error as { message?: string })?.message
      || 'Unknown error'
    toast.add({ title: 'Failed to clear display', description: msg, color: 'error' })
  } finally {
    clearing.value = false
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

        <TemplateMenu />
      </template>

      <template #right>
        <UButton
          label="Clear display"
          icon="i-lucide-x"
          color="neutral"
          variant="subtle"
          :loading="clearing"
          @click="clearDisplay"
        />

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
          Built with Nuxt UI • © {{ new Date().getFullYear() }}
        </p>
      </template>

      <template #right>
        <UButton
          to="https://github.com/nuxt-ui-templates/starter"
          target="_blank"
          icon="i-simple-icons-github"
          aria-label="GitHub"
          color="neutral"
          variant="ghost"
        />
      </template>
    </UFooter>
  </UApp>
</template>
