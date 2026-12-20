import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'
import { automata } from '../../../src/vite.ts'

// Relative paths, so the built game plays from any folder or link. `automata()` brings in the words in `messages/`,
// as a game made with the starter does: no Paraglide project and no import line.
export default defineConfig({ base: './', plugins: [svelte(), automata()] })
