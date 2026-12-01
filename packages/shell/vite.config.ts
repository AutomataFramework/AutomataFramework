import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// One file, `dist/index.js`, with the screens' Svelte compiled in and their styles (Tailwind's too) carried inside it.
// The other packages, Svelte's runtime and every runtime package stay outside it, so a game has one copy of each, and
// GSAP (under its own no-charge licence, not MIT) is never inside this MIT file.
export const external = [
  /^@automataframework\//,
  /^svelte(\/.*)?$/,
  'zod',
  'pixi.js',
  /^gsap(\/.*)?$/,
  'koota',
  'nanostores',
  '@nanostores/persistent',
  'mitt',
  'smol-toml',
]

export default defineConfig({
  plugins: [tailwindcss(), svelte({ compilerOptions: { css: 'injected' } })],
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    rollupOptions: { external },
  },
})
