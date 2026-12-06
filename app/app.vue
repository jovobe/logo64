<script setup lang="ts">
useHead({
  title: 'logo64',
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' }
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico', sizes: '48x48' },
    { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
    { rel: 'apple-touch-icon', href: '/apple-touch-icon.png' }
  ],
  htmlAttrs: {
    lang: 'en'
  }
})

const version = appVersion(useRuntimeConfig().public.appVersion)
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
        <ClearControl />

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
          logo64 • company logos for the Divoom Pixoo64
        </p>
      </template>

      <template #right>
        <ULink
          v-if="version.url"
          :to="version.url"
          target="_blank"
          class="text-sm text-muted font-mono"
        >
          {{ version.label }}
        </ULink>
        <span
          v-else
          class="text-sm text-muted font-mono"
        >{{ version.label }}</span>
      </template>
    </UFooter>
  </UApp>
</template>
