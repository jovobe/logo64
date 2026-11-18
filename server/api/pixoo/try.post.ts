import { DEFAULT_BRIGHTNESS } from '../../../app/utils/brightness'

/**
 * Try: Show an unsaved draft of a Company. Takes the same inputs as
 * create/update — a new image, or a `companyId` whose stored original is used
 * when none is given — and persists nothing about the Company.
 */
export default defineEventHandler(async (event) => {
  const input = await readCompanyInput(event)

  const company = input.companyId ? await companyStore.findById(input.companyId) : null
  if (input.companyId && !company) {
    throw createError({ statusCode: 404, message: 'Company not found' })
  }

  const image = input.image ?? (company ? readCompanySource(company).image : undefined)
  if (!image) {
    throw createError({ statusCode: 400, message: 'A logo or companyId is required' })
  }

  const bgColor = input.bgColor ?? company?.bgColor ?? '#000000'
  const border = input.border ?? company?.border ?? 0
  const brightness = input.brightness ?? company?.brightness ?? DEFAULT_BRIGHTNESS
  const { pixooHex } = await renderLogo(image, bgColor, border)

  // Repeated Trys keep the first returnTo: what was On Display before the Try began.
  const { onDisplay } = await settingsStore.get()
  const returnTo = onDisplay.kind === 'try' ? onDisplay.returnTo : onDisplay

  await runDeviceAction(
    async () => {
      await pixooClient.setBrightness(brightness)
      await pixooClient.showLogo(pixooHex)
    },
    { kind: 'try', returnTo }
  )
  return { success: true }
})
