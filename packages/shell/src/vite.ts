// `@automataframework/shell/vite`: the framework's Vite plugins, for a game's `vite.config.ts`. Formats may change.
import type { Plugin } from 'vite'
import { keepDebugLicence } from './features/debug/licence.ts'
import { automata as words } from './features/words/plugin.ts'

/** The game's own words (see `words/plugin.ts`), and the `?debug` library's licence kept in the game's build. */
export const automata = (options: { root?: string } = {}): Plugin[] => [words(options), keepDebugLicence()]
