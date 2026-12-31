import { svelte } from '@sveltejs/vite-plugin-svelte'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'
import { compactLook } from './src/ui-v2/compact-look.ts'
import { compactShellMessages } from './src/words/compact-packs.ts'
import { debugLicence } from './src/debug/licence.ts'

// `dist/index.js`, the Vite plugin `dist/vite.js`, the Node-safe kinds `dist/kinds.js` and the dev-only `dist/live.js`, with the screens' Svelte compiled in and their styles (Tailwind's too) carried inside it, plus the
// `?debug` window's own chunks (below). The other packages, Svelte's runtime and every runtime package (anime.js for the
// splash moves too) stay outside it, so a game has one copy of each.
export const external = [
  // The preview's local relay belongs to the dev-only live entry. Games need no room package to load it.
  /^@automataframework\/(?!rooms\/same-browser$|shell\/messages\/(es|pt|ja|zh|ko)\.json$)/,
  /^svelte(\/.*)?$/,
  'zod',
  /^animejs(\/.*)?$/,
  'koota',
  'nanostores',
  '@nanostores/persistent',
  'mitt',
  // A replay's video is made with Mediabunny, loaded only when a replay shows its buttons.
  'mediabunny',
  '@colyseus/sdk',
  // The Vite plugin (`dist/vite.js`) runs in Node, at a game's build: Node's own modules and Paraglide stay outside.
  /^node:/,
  /^@inlang\//,
]

// The debug window uses plain Dear ImGui. Keep the optional node editor and plot bindings out of its lazy chunk
// along with the unused FreeType and extension loaders, one of which is misspelt in the library.
export const debugAliases = [
  {
    find: /^\.\/(?:loader-(?:freetype-extensions|freetype|extensions)|imnodes|implot)\.js$/,
    replacement: fileURLToPath(new URL('src/debug/unused-loader.ts', import.meta.url)),
  },
]

/** Atop each chunk of the `?debug` library: its licence, which goes with every copy (the full text ships beside it). */
export const debugBanner = (chunk: { moduleIds: string[] }): string =>
  chunk.moduleIds.some((id) => id.includes('jsimgui')) ? debugLicence : ''

export default defineConfig({
  // The consuming game decides whether to include development tools.
  define: { 'import.meta.env.DEV': 'import.meta.env.DEV' },
  resolve: { alias: debugAliases },
  plugins: [compactLook(), compactShellMessages(), tailwindcss(), svelte({ compilerOptions: { css: 'injected' } })],
  build: {
    lib: {
      entry: {
        kit: 'src/kit.ts',
        'kit-node': 'src/first-steps/pure.ts',
        index: 'src/index.ts',
        vite: 'src/vite.ts',
        kinds: 'src/kinds.ts',
        live: 'src/live.ts',
      },
      formats: ['es'],
    },
    outDir: 'dist',
    emptyOutDir: true,
    minify: false,
    // Minify inline CSS before it becomes a string in the JavaScript bundle.
    cssMinify: true,
    rollupOptions: { external, output: { banner: debugBanner } },
  },
})
