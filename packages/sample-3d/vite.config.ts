import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import game from '../shell/tests/fixtures/test-game/vite.config.ts'

// Preview workers build straight from a checkout, before any package has a dist folder.
const source = (entry: string) => fileURLToPath(new URL('../' + entry, import.meta.url))
export default defineConfig({
  ...game,
  resolve: {
    alias: {
      '@automataframework/worlds/play': source('worlds/src/play.ts'),
      '@automataframework/worlds': source('worlds/src/index.ts'),
      '@automataframework/physics/kinds': source('physics/src/kinds.ts'),
      '@automataframework/physics': source('physics/src/index.ts'),
    },
  },
})
