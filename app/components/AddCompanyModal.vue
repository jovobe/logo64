<script setup lang="ts">
import { MAX_BORDER } from '../utils/letterboxRect'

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
  border: 0,
})

const previewSrc = computed(() =>
  activeTab.value === 'url' ? (form.logoUrl.trim() || null) : fileObjectUrl.value,
)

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
  form.name = ''
  form.logoUrl = ''
  form.bgColor = '#000000'
  form.border = 0
  hexInput.value = '#000000'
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
        body: { name: form.name, logoUrl: form.logoUrl, bgColor: form.bgColor, border: form.border },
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
      formData.append('border', String(form.border))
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
              <UTooltip v-if="previewSrc" text="Suggest color from logo">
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
