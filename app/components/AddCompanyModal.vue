<script setup lang="ts">
const emit = defineEmits<{ added: [] }>()

const open = ref(false)
const loading = ref(false)
const error = ref('')
const activeTab = ref<'url' | 'upload'>('url')
const selectedFile = ref<File | null>(null)
const fileObjectUrl = ref<string | null>(null)

const form = reactive({
  name: '',
  logoUrl: '',
  bgColor: '#000000',
})

const previewSrc = computed(() =>
  activeTab.value === 'url' ? (form.logoUrl.trim() || null) : fileObjectUrl.value,
)

const toast = useToast()

function resetForm() {
  form.name = ''
  form.logoUrl = ''
  form.bgColor = '#000000'
  error.value = ''
  if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
  fileObjectUrl.value = null
  selectedFile.value = null
  activeTab.value = 'url'
}

function onFileChange(event: Event) {
  if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  selectedFile.value = file
  fileObjectUrl.value = file ? URL.createObjectURL(file) : null
}

async function submit() {
  error.value = ''

  if (activeTab.value === 'url') {
    if (!form.name.trim() || !form.logoUrl.trim()) {
      error.value = 'Name and logo URL are required.'
      return
    }

    loading.value = true
    try {
      await $fetch('/api/companies', {
        method: 'POST',
        body: { name: form.name, logoUrl: form.logoUrl, bgColor: form.bgColor },
      })
      toast.add({ title: 'Company added', color: 'success' })
      open.value = false
      resetForm()
      emit('added')
    } catch (err: unknown) {
      error.value = (err as { data?: { message?: string } })?.data?.message
        || (err as { message?: string })?.message
        || 'Something went wrong'
    } finally {
      loading.value = false
    }
  } else {
    if (!form.name.trim()) {
      error.value = 'Company name is required.'
      return
    }
    if (!selectedFile.value) {
      error.value = 'Please select a file to upload.'
      return
    }

    loading.value = true
    try {
      const formData = new FormData()
      formData.append('name', form.name)
      formData.append('bgColor', form.bgColor)
      formData.append('logo', selectedFile.value)

      await $fetch('/api/companies', {
        method: 'POST',
        body: formData,
      })
      toast.add({ title: 'Company added', color: 'success' })
      open.value = false
      resetForm()
      emit('added')
    } catch (err: unknown) {
      error.value = (err as { data?: { message?: string } })?.data?.message
        || (err as { message?: string })?.message
        || 'Something went wrong'
    } finally {
      loading.value = false
    }
  }
}

watch(open, (val) => { if (!val) resetForm() })
</script>

<template>
  <UButton label="Add company" icon="i-lucide-plus" @click="open = true" />

  <UModal v-model:open="open" title="Add company">
    <template #body>
      <div class="space-y-4">
        <UFormField label="Company name" required>
          <UInput v-model="form.name" placeholder="Acme Corp" class="w-full" />
        </UFormField>

        <div>
          <div class="flex rounded-lg border border-gray-200 dark:border-gray-700 overflow-hidden mb-3">
            <button
              type="button"
              class="flex-1 px-4 py-2 text-sm font-medium transition-colors"
              :class="activeTab === 'url' ? 'bg-primary-500 text-white' : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'"
              @click="activeTab = 'url'"
            >
              URL
            </button>
            <button
              type="button"
              class="flex-1 px-4 py-2 text-sm font-medium transition-colors border-l border-gray-200 dark:border-gray-700"
              :class="activeTab === 'upload' ? 'bg-primary-500 text-white' : 'hover:bg-gray-50 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-400'"
              @click="activeTab = 'upload'"
            >
              Upload file
            </button>
          </div>

          <UFormField v-if="activeTab === 'url'" label="Logo URL" required>
            <UInput v-model="form.logoUrl" placeholder="https://example.com/logo.png" class="w-full" />
          </UFormField>

          <UFormField v-else label="Logo file" required>
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
              class="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-sm file:font-medium file:bg-gray-100 dark:file:bg-gray-700 file:text-gray-700 dark:file:text-gray-300 hover:file:bg-gray-200 dark:hover:file:bg-gray-600 cursor-pointer"
              @change="onFileChange"
            />
            <p class="mt-1 text-xs text-muted">PNG, JPG, WebP, or SVG</p>
          </UFormField>
        </div>

        <UFormField label="Background color">
          <div class="flex items-center gap-2">
            <input v-model="form.bgColor" type="color" class="h-8 w-12 cursor-pointer rounded border" />
            <span class="text-sm text-muted font-mono">{{ form.bgColor }}</span>
          </div>
        </UFormField>

        <PixooPreview :logo-src="previewSrc" :bg-color="form.bgColor" />

        <UAlert v-if="error" color="error" :description="error" />
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <UButton label="Cancel" color="neutral" variant="ghost" :disabled="loading" @click="open = false" />
        <UButton label="Save" :loading="loading" @click="submit" />
      </div>
    </template>
  </UModal>
</template>
