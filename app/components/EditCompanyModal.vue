<script setup lang="ts">
import { MAX_BORDER } from '../utils/letterboxRect'
import { DEFAULT_BRIGHTNESS } from '../utils/brightness'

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

const props = defineProps<{ company: Company }>()
const emit = defineEmits<{ updated: [company: Company], deleted: [id: string] }>()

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
  brightness: props.company.brightness ?? DEFAULT_BRIGHTNESS
})

// Preview from the pristine original (not the baked thumbnail) so the canvas can
// apply the live border/background. Versioned with updatedAt so the immutable
// cache is refreshed after a new logo is uploaded.
const existingImageSrc = computed(
  () => `/api/companies/${props.company.id}/original?v=${props.company.updatedAt}`
)

const previewSrc = computed(() => {
  if (activeTab.value === 'upload' && fileObjectUrl.value) return fileObjectUrl.value
  if (activeTab.value === 'url' && form.logoUrl.trim()) return form.logoUrl.trim()
  return existingImageSrc.value
})

const toast = useToast()
const { trying, tryOnDevice, cancelTry, keepTry, reset: resetTry } = useTryOnDevice()

// The form's current values as Try takes them. Without a new logo, Try uses
// the Company's stored original.
function tryDraft(): TryDraft {
  const settings = { companyId: props.company.id, bgColor: form.bgColor, border: form.border, brightness: form.brightness }
  if (activeTab.value === 'upload' && selectedFile.value) {
    const formData = new FormData()
    formData.append('companyId', settings.companyId)
    formData.append('bgColor', settings.bgColor)
    formData.append('border', String(settings.border))
    formData.append('brightness', String(settings.brightness))
    formData.append('logo', selectedFile.value)
    return formData
  }
  const logoUrl = activeTab.value === 'url' ? form.logoUrl.trim() : ''
  return logoUrl ? { ...settings, logoUrl } : settings
}

function tryIt() {
  error.value = ''
  return tryOnDevice(tryDraft())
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
  form.name = props.company.name
  form.logoUrl = ''
  form.bgColor = props.company.bgColor
  form.border = props.company.border ?? 0
  form.brightness = props.company.brightness ?? DEFAULT_BRIGHTNESS
  hexInput.value = props.company.bgColor
  error.value = ''
  picking.value = false
  if (fileObjectUrl.value) URL.revokeObjectURL(fileObjectUrl.value)
  fileObjectUrl.value = null
  selectedFile.value = null
  activeTab.value = 'url'
  confirmDelete.value = false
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
  if (!form.name.trim()) {
    error.value = 'Company name is required.'
    return
  }

  loading.value = true
  try {
    let result: Company & { deviceError?: string }

    const hasNewLogoUrl = activeTab.value === 'url' && form.logoUrl.trim()
    const hasNewFile = activeTab.value === 'upload' && selectedFile.value

    if (hasNewFile) {
      const formData = new FormData()
      formData.append('name', form.name)
      formData.append('bgColor', form.bgColor)
      formData.append('border', String(form.border))
      formData.append('brightness', String(form.brightness))
      formData.append('logo', selectedFile.value!)
      result = await $fetch<Company & { deviceError?: string }>(`/api/companies/${props.company.id}`, { method: 'PUT', body: formData })
    } else {
      result = await $fetch<Company & { deviceError?: string }>(`/api/companies/${props.company.id}`, {
        method: 'PUT',
        body: {
          name: form.name,
          bgColor: form.bgColor,
          border: form.border,
          brightness: form.brightness,
          ...(hasNewLogoUrl ? { logoUrl: form.logoUrl } : {})
        }
      })
    }

    // Saving the On Display Company re-Shows it; the save stands even if that fails.
    const { deviceError, ...company } = result
    if (deviceError) {
      toast.add({ title: 'Company updated, but the display was not refreshed', description: deviceError, color: 'warning' })
    } else {
      toast.add({ title: 'Company updated', color: 'success' })
    }
    await keepTry(company.id)
    open.value = false
    emit('updated', company)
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
// Closing without saving after a Try restores the display; a successful save
// has already ended the Try via keepTry().
watch(open, (val) => {
  if (!val) void cancelTry()
  resetForm()
})
</script>

<template>
  <UButton
    size="xs"
    variant="ghost"
    icon="i-lucide-pencil"
    aria-label="Edit company"
    @click="open = true"
  />

  <UModal
    v-model:open="open"
    :title="`Edit ${company.name}`"
    :ui="{ content: 'max-w-3xl' }"
  >
    <template #body>
      <div class="grid gap-x-8 gap-y-6 sm:grid-cols-[auto_1fr]">
        <!-- Anchored preview: the panel you're editing, kept in view while you tweak. -->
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
            <div>
              <p class="text-sm font-medium text-highlighted">
                Logo
              </p>
              <p class="text-xs text-muted">
                Leave blank to keep the current logo.
              </p>
            </div>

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
                <div class="ml-auto flex items-center gap-1.5">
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

          <UAlert
            v-if="confirmDelete"
            color="error"
            title="Delete company?"
            :description="`This will permanently remove ${company.name} and its logo files.`"
          />
        </div>
      </div>
    </template>

    <template #footer>
      <div class="flex justify-between gap-2 w-full">
        <template v-if="confirmDelete">
          <UButton
            label="Cancel"
            color="neutral"
            variant="ghost"
            :disabled="deleting"
            @click="confirmDelete = false"
          />
          <UButton
            label="Yes, delete"
            color="error"
            :loading="deleting"
            @click="doDelete"
          />
        </template>
        <template v-else>
          <UButton
            label="Delete"
            color="error"
            variant="ghost"
            :disabled="loading"
            @click="confirmDelete = true"
          />
          <div class="flex gap-2">
            <UButton
              label="Try on device"
              icon="i-lucide-monitor-play"
              color="neutral"
              variant="outline"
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
      </div>
    </template>
  </UModal>
</template>
