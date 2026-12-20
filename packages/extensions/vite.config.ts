import { svelte } from '@sveltejs/vite-plugin-svelte'
import { globSync } from 'node:fs'
import { defineConfig } from 'vite'

const entries = globSync(['entries/*.ts', 'entries/ui/*.ts'], { cwd: 'src' })

export default defineConfig({
  plugins: [svelte({ compilerOptions: { css: 'injected' } })],
  build: {
    lib: {
      entry: Object.fromEntries(entries.map((file) => [file.slice(0, -3), 'src/' + file])),
      formats: ['es'],
    },
    minify: false,
    rollupOptions: {
      external: [/^svelte(\/.*)?$/, '@automataframework/core', '@automataframework/shell/kit', 'zod'],
    },
  },
})
