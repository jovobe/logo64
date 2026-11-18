<script setup lang="ts">
import { MAX_BORDER } from '../utils/letterboxRect'
import { DEFAULT_BRIGHTNESS } from '../utils/brightness'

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
  brightness: DEFAULT_BRIGHTNESS
})

const previewSrc = computed(() =>
  activeTab.value === 'url' ? (form.logoUrl.trim() || null) : fileObjectUrl.value
)

const toast = useToast()
const { trying, tryOnDevice, cancelTry, keepTry, reset: resetTry } = useTryOnDevice()

// The form's current values as Try takes them; null until there is a logo to show.
function tryDraft(): TryDraft | null {
  const settings = { bgColor: form.bgColor, border: form.border, brightness: form.brightness }
  if (activeTab.value === 'upload') {
    if (!selectedFile.value) return null
    const formData = new FormData()
    formData.append('bgColor', settings.bgColor)
    formData.append('border', String(settings.border))
    formData.append('brightness', String(settings.brightness))
    formData.append('logo', selectedFile.value)
    return formData
  }
  return form.logoUrl.trim() ? { ...settings, logoUrl: form.logoUrl } : null
}

async function tryIt() {
  error.value = ''
  const draft = tryDraft()
  if (!draft) {
    error.value = 'Add a logo to try it on the device.'
    return
  }
  await tryOnDevice(draft)
}

const PRESET_COLORS = ['#000000', '#ffffff', '#111827', '#f3f4f6', '#374151'] as const
const hexInput = ref(form.bgColor)
const suggesting = ref(false)

// Eyedropper: arm the live preview, then a click there sets bgColor.
const picking = ref(false)
const pickTainted = ref(false)
const loadingForPicking = ref(false)

function onPick(hex: string) {
  form.bgColor = hex
}

// Escape hatch for a tainted cross-origin URL logo: pull it through the
// same-origin proxy into an uploaded File, which un-taints the canvas so the
// pipette and Match work and the file persists via the existing upload path.
async function loadForPicking() {
  const url = previewSrc.value
  if (!url) return
  loadingForPicking.value = true
  try {
    const file = await loadImageForPicking(url)
    if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
    selectedFile.value = file
    fileObjectUrl.value = URL.createObjectURL(file)
    activeTab.value = 'upload'
    pickTainted.value = false
  } catch {
    toast.add({ title: 'Could not load image for picking', description: 'The logo URL could not be fetched.', color: 'error' })
  } finally {
    loadingForPicking.value = false
  }
}

watch(() => form.bgColor, (val) => {
  hexInput.value = val
})

// A changed logo means the armed preview no longer matches what's shown.
watch(previewSrc, () => {
  picking.value = false
})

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
  form.brightness = DEFAULT_BRIGHTNESS
  hexInput.value = '#000000'
  error.value = ''
  picking.value = false
  if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
  fileObjectUrl.value = null
  selectedFile.value = null
  activeTab.value = 'url'
  resetTry()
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
      const created = await $fetch<{ id: string }>('/api/companies', {
        method: 'POST',
        body: { name: form.name, logoUrl: form.logoUrl, bgColor: form.bgColor, border: form.border, brightness: form.brightness }
      })
      toast.add({ title: 'Company added', color: 'success' })
      await keepTry(created.id)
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
      formData.append('brightness', String(form.brightness))
      formData.append('logo', selectedFile.value)

      const created = await $fetch<{ id: string }>('/api/companies', {
        method: 'POST',
        body: formData
      })
      toast.add({ title: 'Company added', color: 'success' })
      await keepTry(created.id)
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

// Closing without saving (Cancel, Escape, overlay) after a Try restores the
// display; a successful save has already ended the Try via keepTry().
watch(open, (val) => {
  if (val) return
  void cancelTry()
  resetForm()
})
</script>

<template>
  <UButton
    label="Add company"
    icon="i-lucide-plus"
    @click="open = true"
  />

  <UModal
    v-model:open="open"
    title="Add company"
    :ui="{ content: 'max-w-3xl' }"
  >
    <template #body>
      <div class="grid gap-x-8 gap-y-6 sm:grid-cols-[auto_1fr]">
        <!-- Anchored preview: the panel takes shape as you fill the form in. -->
        <div class="flex justify-center sm:sticky sm:top-0 sm:self-start">
          <PixooPreview
            v-model:armed="picking"
            :logo-src="previewSrc"
            :bg-color="form.bgColor"
            :border="form.border"
            @pick="onPick"
            @taint="pickTainted = $event"
          />
        </div>

        <div class="min-w-0 space-y-5">
          <UFormField
            label="Company name"
            required
          >
            <UInput
              v-model="form.name"
              placeholder="Acme Corp"
              class="w-full"
            />
          </UFormField>

          <!-- Logo source comes before appearance: it's the actual content. -->
          <div class="space-y-2">
            <p class="text-sm font-medium text-highlighted">
              Logo <span class="text-error">*</span>
            </p>

            <div class="inline-flex gap-0.5 rounded-lg bg-elevated p-0.5 ring-1 ring-default">
              <button
                v-for="tab in (['url', 'upload'] as const)"
                :key="tab"
                type="button"
                class="rounded-md px-3 py-1 text-sm font-medium transition-colors"
                :class="activeTab === tab ? 'bg-default text-highlighted shadow-sm' : 'text-muted hover:text-default'"
                @click="activeTab = tab"
              >
                {{ tab === 'url' ? 'URL' : 'Upload' }}
              </button>
            </div>

            <UInput
              v-if="activeTab === 'url'"
              v-model="form.logoUrl"
              placeholder="https://example.com/logo.png"
              class="w-full"
            />
            <div v-else>
              <input
                type="file"
                accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
                class="block w-full cursor-pointer text-sm text-muted file:mr-3 file:cursor-pointer file:rounded-md file:border-0 file:bg-elevated file:px-3 file:py-1.5 file:text-sm file:font-medium file:text-default hover:file:bg-accented"
                @change="onFileChange"
              >
              <p class="mt-1.5 text-xs text-muted">
                PNG, JPG, WebP, or SVG.
              </p>
            </div>
          </div>

          <UFormField label="Background">
            <div class="space-y-2.5">
              <div class="flex items-center gap-2">
                <input
                  v-model="form.bgColor"
                  type="color"
                  aria-label="Background color picker"
                  class="h-8 w-10 flex-shrink-0 cursor-pointer rounded border border-default bg-transparent p-0.5"
                >
                <UInput
                  v-model="hexInput"
                  placeholder="#000000"
                  maxlength="7"
                  class="flex-1 font-mono"
                  @blur="applyHex"
                  @keydown.enter.prevent="applyHex"
                />
              </div>
              <div class="flex items-center gap-1.5">
                <button
                  v-for="color in PRESET_COLORS"
                  :key="color"
                  type="button"
                  class="ring-offset-background size-6 rounded-sm border border-default/40 transition-all"
                  :class="form.bgColor === color ? 'ring-2 ring-primary ring-offset-1' : 'ring-offset-1 hover:ring-1 hover:ring-default/60'"
                  :style="{ backgroundColor: color }"
                  :title="color"
                  @click="form.bgColor = color"
                />
                <div
                  v-if="previewSrc"
                  class="ml-auto flex items-center gap-1.5"
                >
                  <UButton
                    v-if="pickTainted"
                    size="xs"
                    variant="soft"
                    color="primary"
                    icon="i-lucide-download"
                    label="Load image for picking"
                    :loading="loadingForPicking"
                    @click="loadForPicking"
                  />
                  <UTooltip
                    :text="pickTainted
                      ? 'This logo can\'t be read for picking (cross-origin) — try uploading the file'
                      : picking ? 'Click the preview to pick · Esc to cancel' : 'Pick a color from a pixel in the logo'"
                  >
                    <UButton
                      size="xs"
                      :variant="picking ? 'solid' : 'soft'"
                      :color="picking ? 'primary' : 'neutral'"
                      icon="i-lucide-pipette"
                      square
                      aria-label="Pick background color from logo"
                      :disabled="pickTainted"
                      @click="picking = !picking"
                    />
                  </UTooltip>
                  <UTooltip text="Pull the background color from the logo">
                    <UButton
                      size="xs"
                      variant="soft"
                      color="primary"
                      icon="i-lucide-sparkles"
                      label="Match"
                      :loading="suggesting"
                      @click="suggestColor"
                    />
                  </UTooltip>
                </div>
              </div>
            </div>
          </UFormField>

          <div class="space-y-2">
            <div class="flex items-center justify-between">
              <label class="text-sm font-medium text-highlighted">Padding</label>
              <span class="font-mono text-xs text-muted">{{ form.border }} px</span>
            </div>
            <USlider
              v-model="form.border"
              :min="0"
              :max="MAX_BORDER"
              :step="1"
            />
            <p class="text-xs text-muted">
              Breathing room around the logo, in panel pixels.
            </p>
          </div>

          <BrightnessField v-model="form.brightness" />

          <UAlert
            v-if="error"
            color="error"
            :description="error"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-end gap-2">
        <UButton
          label="Try on device"
          icon="i-lucide-monitor-play"
          color="neutral"
          variant="outline"
          class="mr-auto"
          :loading="trying"
          :disabled="loading"
          @click="tryIt"
        />
        <UButton
          label="Cancel"
          color="neutral"
          variant="ghost"
          :disabled="loading"
          @click="open = false"
        />
        <UButton
          label="Save"
          :loading="loading"
          @click="submit"
        />
      </div>
    </template>
  </UModal>
</template>
