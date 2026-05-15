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
        <span class="text-sm font-medium text-center truncate w-full text-center">{{ company.name }}</span>
      </div>
    </div>
  </UContainer>
</template>
