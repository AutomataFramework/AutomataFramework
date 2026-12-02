import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// `dist/index.js` (plus the `?debug` window's chunks, below), with the screens' Svelte compiled in and their styles (Tailwind's too) carried inside it.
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

// The `?debug` library (Dear ImGui) goes inside the shell as a chunk of its own, loaded only with `?debug`. Its loaders
// for FreeType and extensions are never used, and one is misspelt in the library, so each is a stand-in.
export const debugAliases = [
  {
    find: /^\.\/loader-(freetype-extensions|freetype|extensions)\.js$/,
    replacement: fileURLToPath(new URL('src/features/debug/unused-loader.ts', import.meta.url)),
  },
]

export default defineConfig({
  resolve: { alias: debugAliases },
  plugins: [tailwindcss(), svelte({ compilerOptions: { css: 'injected' } })],
  build: {
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    rollupOptions: { external },
  },
})
