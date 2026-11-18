/**
 * Cancel Try: put back what was On Display before the Try began. The returnTo
 * Company is Shown again; anything else (clock, unknown, a deleted Company) is
 * Cleared. Outside a Try this does nothing.
 */
export default defineEventHandler(async () => {
  const { onDisplay } = await settingsStore.get()
  if (onDisplay.kind !== 'try') return { success: true }

  const { returnTo } = onDisplay
  const company = returnTo.kind === 'company' ? await companyStore.findById(returnTo.companyId) : null
  if (company) {
    await showCompany(company)
  } else {
    await clearToClock()
  }
  return { success: true }
})
