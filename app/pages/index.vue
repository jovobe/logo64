<script setup lang="ts">
interface Company {
  id: string
  name: string
  bgColor: string
  border: number
  brightness: number
  logoPath: string
  createdAt: string
  updatedAt: string
}

const { data: companies, refresh } = await useFetch<Company[]>('/api/companies')
const { data: settings } = await useAppSettings()
const toast = useToast()

function isOnDisplay(company: Company) {
  const onDisplay = settings.value?.onDisplay
  return onDisplay?.kind === 'company' && onDisplay.companyId === company.id
}

const pushing = ref<string | null>(null)

async function showOnPixoo(company: Company) {
  pushing.value = company.id
  try {
    await $fetch('/api/pixoo/show', { method: 'POST', body: { companyId: company.id } })
    toast.add({ title: `${company.name} sent to Pixoo`, color: 'success' })
  } catch (err: unknown) {
    const msg = (err as { data?: { message?: string } })?.data?.message
      || (err as { message?: string })?.message
      || 'Failed to push to Pixoo'
    toast.add({ title: msg, color: 'error' })
  } finally {
    pushing.value = null
    refreshAppSettings()
  }
}

function onCompanyUpdated(_updated: Company) {
  refresh()
  // Saving the On Display Company re-Shows it, which can move On Display.
  refreshAppSettings()
}

function onCompanyDeleted(_id: string) {
  refresh()
  refreshAppSettings()
}
</script>

<template>
  <UContainer class="py-8">
    <div class="flex items-center justify-between mb-6">
      <h1 class="text-2xl font-bold">
        Companies
      </h1>
      <AddCompanyModal @added="refresh()" />
    </div>

    <div
      v-if="!companies?.length"
      class="text-center py-20 text-muted"
    >
      <UIcon
        name="i-lucide-building-2"
        class="w-10 h-10 mx-auto mb-3 opacity-40"
      />
      <p class="font-medium mb-1">
        No companies yet
      </p>
      <p class="text-sm mb-5">
        Add your first company to get started
      </p>
      <AddCompanyModal @added="refresh()" />
    </div>

    <div
      v-else
      class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-4"
    >
      <div
        v-for="company in companies"
        :key="company.id"
        class="rounded-xl border border-default overflow-hidden hover:border-primary/60 hover:shadow-md transition-all"
      >
        <div
          class="h-28 flex items-center justify-center"
          :style="{ backgroundColor: company.bgColor }"
        >
          <NuxtImg
            provider="none"
            :src="`/api/companies/${company.id}/thumbnail?v=${company.updatedAt}`"
            width="64"
            height="64"
            class="w-16 h-16 object-contain"
            :alt="company.name"
          />
        </div>

        <div class="p-3 space-y-2">
          <div class="flex items-center gap-1.5">
            <span
              class="inline-block w-3 h-3 rounded-sm border border-default/50 flex-shrink-0"
              :style="{ backgroundColor: company.bgColor }"
              :title="company.bgColor"
            />
            <span
              class="flex-shrink-0 font-mono text-xs text-muted"
              title="Brightness"
            >☀ {{ company.brightness }}%</span>
            <span class="text-sm font-medium truncate">{{ company.name }}</span>
            <UBadge
              v-if="isOnDisplay(company)"
              label="On display"
              color="primary"
              variant="subtle"
              size="sm"
              class="ml-auto flex-shrink-0"
            />
          </div>

          <div class="flex items-center gap-1 -ml-2">
            <UButton
              size="xs"
              variant="ghost"
              icon="i-lucide-monitor"
              label="Show"
              :loading="pushing === company.id"
              class="flex-1 justify-start"
              @click="showOnPixoo(company)"
            />
            <EditCompanyModal
              :company="company"
              @updated="onCompanyUpdated"
              @deleted="onCompanyDeleted"
            />
          </div>
        </div>
      </div>
    </div>
  </UContainer>
</template>
