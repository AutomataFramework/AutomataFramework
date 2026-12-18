// `@automataframework/shell/vite`: the framework's Vite plugins, for a game's `vite.config.ts`. Formats may change.
import { roomLoader } from './features/room-loader/plugin.ts'
import type { Plugin } from 'vite'
import { keepDebugLicence } from './features/debug/licence.ts'
import { liveContent } from './features/live/plugin.ts'
import { automata as words } from './features/words/plugin.ts'

/**
 * The game's own words (see `words/plugin.ts`), the `?debug` library's licence kept in the game's build, and, with
 * `npm run dev` only, a changed content file taken live (see `live/plugin.ts`).
 */
export const automata = (options: { root?: string } = {}): Plugin[] => [
  words(options),
  roomLoader(options),
  keepDebugLicence(),
  liveContent(options),
]
