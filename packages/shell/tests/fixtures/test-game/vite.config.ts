import { instrument } from '../g-4a/instrument.ts'
import { defineConfig } from 'vite'
import { automata } from '../../../src/vite.ts'

// Relative paths, so the built game plays from any folder or link. `automata()` brings in the words in `messages/`,
// as a game made with the starter does: no Paraglide project and no import line.
export default defineConfig({ base: './', plugins: [automata(), process.env.G4A ? instrument() : false] })
