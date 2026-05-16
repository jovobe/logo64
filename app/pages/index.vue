<script setup lang="ts">
interface Company {
  id: string
  name: string
  bgColor: string
  logoPath: string
  createdAt: string
  updatedAt: string
}

const { data: companies, refresh } = await useFetch<Company[]>('/api/companies')
const toast = useToast()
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
  }
}

function onCompanyUpdated(_updated: Company) {
  refresh()
}

function onCompanyDeleted(_id: string) {
  refresh()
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

    <div v-if="!companies?.length" class="text-center py-16 text-muted">
      <p class="mb-4">
        No companies yet.
      </p>
      <AddCompanyModal @added="refresh()" />
    </div>

    <div v-else class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-4">
      <div
        v-for="company in companies"
        :key="company.id"
        class="flex flex-col items-center gap-2 p-3 rounded-lg border border-default hover:border-primary transition-colors"
      >
        <div
          class="w-16 h-16 rounded flex items-center justify-center overflow-hidden"
          :style="{ backgroundColor: company.bgColor }"
        >
          <NuxtImg
            provider="none"
            :src="`/api/companies/${company.id}/thumbnail`"
            width="64"
            height="64"
            class="w-16 h-16 object-contain"
            :alt="company.name"
          />
        </div>
        <div class="flex items-center gap-1.5 w-full justify-center">
          <span
            class="inline-block w-3 h-3 rounded-sm border border-default/50 flex-shrink-0"
            :style="{ backgroundColor: company.bgColor }"
            :title="company.bgColor"
          />
          <span class="text-sm font-medium truncate">{{ company.name }}</span>
        </div>
        <UButton
          size="xs"
          variant="ghost"
          icon="i-lucide-monitor"
          label="Show on Pixoo"
          :loading="pushing === company.id"
          class="w-full"
          @click="showOnPixoo(company)"
        />
        <div class="flex justify-center">
          <EditCompanyModal
            :company="company"
            @updated="onCompanyUpdated"
            @deleted="onCompanyDeleted"
          />
        </div>
      </div>
    </div>
  </UContainer>
</template>
