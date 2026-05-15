export default defineEventHandler(async () => {
  const companies = await companyStore.getAll()
  return companies.map(({ pixooHex: _hex, ...rest }) => rest)
})
