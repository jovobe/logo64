<script setup lang="ts">
interface Company {
  id: string
  name: string
  bgColor: string
  logoPath: string
  createdAt: string
  updatedAt: string
}

const props = defineProps<{ company: Company }>()
const emit = defineEmits<{ updated: [company: Company]; deleted: [id: string] }>()

const open = ref(false)
const loading = ref(false)
const deleting = ref(false)
const confirmDelete = ref(false)
const error = ref('')
const activeTab = ref<'url' | 'upload'>('url')
const selectedFile = ref<File | null>(null)
const fileObjectUrl = ref<string | null>(null)

const form = reactive({
  name: props.company.name,
  logoUrl: '',
  bgColor: props.company.bgColor,
})

const existingThumbnailSrc = `/api/companies/${props.company.id}/thumbnail`

const previewSrc = computed(() => {
  if (activeTab.value === 'upload' && fileObjectUrl.value) return fileObjectUrl.value
  if (activeTab.value === 'url' && form.logoUrl.trim()) return form.logoUrl.trim()
  return existingThumbnailSrc
})

const toast = useToast()

function resetForm() {
  form.name = props.company.name
  form.logoUrl = ''
  form.bgColor = props.company.bgColor
  error.value = ''
  if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
  fileObjectUrl.value = null
  selectedFile.value = null
  activeTab.value = 'url'
  confirmDelete.value = false
}

function onFileChange(event: Event) {
  if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
  const file = (event.target as HTMLInputElement).files?.[0] ?? null
  selectedFile.value = file
  fileObjectUrl.value = file ? URL.createObjectURL(file) : null
}

async function submit() {
  error.value = ''
  if (!form.name.trim()) {
    error.value = 'Company name is required.'
    return
  }

  loading.value = true
  try {
    let result: Company

    const hasNewLogoUrl = activeTab.value === 'url' && form.logoUrl.trim()
    const hasNewFile = activeTab.value === 'upload' && selectedFile.value

    if (hasNewFile) {
      const formData = new FormData()
      formData.append('name', form.name)
      formData.append('bgColor', form.bgColor)
      formData.append('logo', selectedFile.value!)
      result = await $fetch<Company>(`/api/companies/${props.company.id}`, { method: 'PUT', body: formData })
    } else {
      result = await $fetch<Company>(`/api/companies/${props.company.id}`, {
        method: 'PUT',
        body: {
          name: form.name,
          bgColor: form.bgColor,
          ...(hasNewLogoUrl ? { logoUrl: form.logoUrl } : {}),
        },
      })
    }

    toast.add({ title: 'Company updated', color: 'success' })
    open.value = false
    emit('updated', result)
  } catch (err: unknown) {
    error.value = (err as { data?: { message?: string } })?.data?.message
      || (err as { message?: string })?.message
      || 'Something went wrong'
  } finally {
    loading.value = false
  }
}

async function doDelete() {
  deleting.value = true
  try {
    await $fetch(`/api/companies/${props.company.id}`, { method: 'DELETE' })
    toast.add({ title: `${props.company.name} deleted`, color: 'success' })
    open.value = false
    emit('deleted', props.company.id)
  } catch (err: unknown) {
    error.value = (err as { data?: { message?: string } })?.data?.message
      || (err as { message?: string })?.message
      || 'Delete failed'
  } finally {
    deleting.value = false
  }
}

watch(open, (val) => { if (!val) resetForm() })
</script>

<template>
  <UButton
    size="xs"
    variant="ghost"
    icon="i-lucide-pencil"
    aria-label="Edit company"
    @click="open = true"
  />

  <UModal v-model:open="open" :title="`Edit ${company.name}`">
    <template #body>
      <div class="space-y-4">
        <UFormField label="Company name" required>
          <UInput v-model="form.name" placeholder="Acme Corp" class="w-full" />
        </UFormField>

        <UFormField label="Background color">
          <div class="flex items-center gap-2">
            <input v-model="form.bgColor" type="color" class="h-8 w-12 cursor-pointer rounded border" />
            <span class="text-sm text-muted font-mono">{{ form.bgColor }}</span>
          </div>
        </UFormField>

        <PixooPreview :logo-src="previewSrc" :bg-color="form.bgColor" />

        <div>
          <p class="text-sm font-medium mb-2">
            Replace logo <span class="text-muted font-normal">(optional — leave blank to keep existing)</span>
          </p>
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

          <UFormField v-if="activeTab === 'url'" label="Logo URL">
            <UInput v-model="form.logoUrl" placeholder="https://example.com/logo.png" class="w-full" />
          </UFormField>

          <UFormField v-else label="Logo file">
            <input
              type="file"
              accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
              class="block w-full text-sm text-gray-500 dark:text-gray-400 file:mr-4 file:py-1.5 file:px-3 file:rounded file:border-0 file:text-sm file:font-medium file:bg-gray-100 dark:file:bg-gray-700 file:text-gray-700 dark:file:text-gray-300 hover:file:bg-gray-200 dark:hover:file:bg-gray-600 cursor-pointer"
              @change="onFileChange"
            />
            <p class="mt-1 text-xs text-muted">PNG, JPG, WebP, or SVG</p>
          </UFormField>
        </div>

        <UAlert v-if="error" color="error" :description="error" />

        <template v-if="confirmDelete">
          <UAlert
            color="error"
            title="Delete company?"
            :description="`This will permanently remove ${company.name} and its logo files.`"
          />
        </template>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-between gap-2 w-full">
        <template v-if="confirmDelete">
          <UButton label="Cancel" color="neutral" variant="ghost" :disabled="deleting" @click="confirmDelete = false" />
          <UButton label="Yes, delete" color="error" :loading="deleting" @click="doDelete" />
        </template>
        <template v-else>
          <UButton label="Delete" color="error" variant="ghost" :disabled="loading" @click="confirmDelete = true" />
          <div class="flex gap-2">
            <UButton label="Cancel" color="neutral" variant="ghost" :disabled="loading" @click="open = false" />
            <UButton label="Save" :loading="loading" @click="submit" />
          </div>
        </template>
      </div>
    </template>
  </UModal>
</template>
