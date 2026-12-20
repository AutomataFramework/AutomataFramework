import { automata } from '@automataframework/shell/vite'
import { defineConfig } from 'vite'

// Relative paths, so the game plays from any link, such as github.io/my-game/. `automata()` brings in the game's own
// words from `messages/`, in the languages `public/automata.json` lists.
export default defineConfig({ base: './', plugins: [automata()] })
