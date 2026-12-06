import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    environment: 'node',
    // The release scripts under .github/ are tested with `bun test ./.github`.
    exclude: [...configDefaults.exclude, '.github/**']
  }
})
