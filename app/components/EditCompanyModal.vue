<script setup lang="ts">
import { MAX_BORDER } from '../utils/letterboxRect'

interface Company {
  id: string
  name: string
  bgColor: string
  border: number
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
  border: props.company.border ?? 0,
})

// Preview from the pristine original (not the baked thumbnail) so the canvas can
// apply the live border/background. Versioned with updatedAt so the immutable
// cache is refreshed after a new logo is uploaded.
const existingImageSrc = computed(
  () => `/api/companies/${props.company.id}/original?v=${props.company.updatedAt}`,
)

const previewSrc = computed(() => {
  if (activeTab.value === 'upload' && fileObjectUrl.value) return fileObjectUrl.value
  if (activeTab.value === 'url' && form.logoUrl.trim()) return form.logoUrl.trim()
  return existingImageSrc.value
})

const toast = useToast()

const PRESET_COLORS = ['#000000', '#ffffff', '#111827', '#f3f4f6', '#374151'] as const
const hexInput = ref(form.bgColor)
const suggesting = ref(false)

watch(() => form.bgColor, (val) => { hexInput.value = val })

function applyHex() {
  let val = hexInput.value.trim()
  if (!val.startsWith('#')) val = '#' + val
  if (/^#[0-9a-fA-F]{6}$/.test(val)) {
    form.bgColor = val.toLowerCase()
  } else {
    hexInput.value = form.bgColor
  }
}

async function suggestColor() {
  const src = previewSrc.value
  if (!src) return
  suggesting.value = true
  try {
    const color = await extractBgColor(src)
    if (color) {
      form.bgColor = color
    } else {
      toast.add({ title: 'Could not analyze logo', description: 'CORS blocks URL analysis — try uploading the file instead.', color: 'warning' })
    }
  } finally {
    suggesting.value = false
  }
}

function resetForm() {
  form.name = props.company.name
  form.logoUrl = ''
  form.bgColor = props.company.bgColor
  form.border = props.company.border ?? 0
  hexInput.value = props.company.bgColor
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
      formData.append('border', String(form.border))
      formData.append('logo', selectedFile.value!)
      result = await $fetch<Company>(`/api/companies/${props.company.id}`, { method: 'PUT', body: formData })
    } else {
      result = await $fetch<Company>(`/api/companies/${props.company.id}`, {
        method: 'PUT',
        body: {
          name: form.name,
          bgColor: form.bgColor,
          border: form.border,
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

// Re-seed from the (possibly refreshed) company on every open, and clear
// transient state on close. Seeding only at setup/close left the form showing
// stale values after a save, since the reused instance never re-read props.
watch(open, () => { resetForm() })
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
          <div class="space-y-2">
            <div class="flex items-center gap-2">
              <input
                v-model="form.bgColor"
                type="color"
                class="h-8 w-10 cursor-pointer rounded border border-default p-0.5 bg-transparent flex-shrink-0"
              />
              <UInput
                v-model="hexInput"
                placeholder="#000000"
                maxlength="7"
                class="flex-1 font-mono"
                @blur="applyHex"
                @keydown.enter.prevent="applyHex"
              />
              <UTooltip text="Suggest color from logo">
                <UButton
                  size="xs"
                  variant="ghost"
                  icon="i-lucide-sparkles"
                  :loading="suggesting"
                  aria-label="Suggest color from logo"
                  @click="suggestColor"
                />
              </UTooltip>
            </div>
            <div class="flex items-center gap-1.5">
              <button
                v-for="color in PRESET_COLORS"
                :key="color"
                type="button"
                class="w-6 h-6 rounded-sm border border-default/40 transition-all ring-offset-background"
                :class="form.bgColor === color ? 'ring-2 ring-primary ring-offset-1' : 'hover:ring-1 hover:ring-default/60 ring-offset-1'"
                :style="{ backgroundColor: color }"
                :title="color"
                @click="form.bgColor = color"
              />
            </div>
          </div>
        </UFormField>

        <UFormField label="Border" :hint="`0–${MAX_BORDER} px`">
          <UInput
            v-model.number="form.border"
            type="number"
            :min="0"
            :max="MAX_BORDER"
            :step="1"
            class="w-full"
          />
          <p class="mt-1 text-xs text-muted">Transparent margin (filled with the background color) around the logo.</p>
        </UFormField>

        <PixooPreview :logo-src="previewSrc" :bg-color="form.bgColor" :border="form.border" />

        <div>
          <p class="text-sm font-medium mb-2">
            Replace logo <span class="text-muted font-normal">(optional — leave blank to keep existing)</span>
          </p>
          <div class="flex w-full mb-3">
            <UButton
              label="URL"
              :variant="activeTab === 'url' ? 'solid' : 'outline'"
              color="neutral"
              class="flex-1"
              @click="activeTab = 'url'"
            />
            <UButton
              label="Upload file"
              :variant="activeTab === 'upload' ? 'solid' : 'outline'"
              color="neutral"
              class="flex-1"
              @click="activeTab = 'upload'"
            />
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
