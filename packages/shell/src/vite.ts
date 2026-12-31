// `@automataframework/shell/vite`: the framework's Vite plugins, for a game's `vite.config.ts`. Formats may change.
import { singleLook } from './files/look.ts'
import { roomLoader } from './files/plugin.ts'
import type { Plugin } from 'vite'
import { definePlaytest } from './playtest/define.ts'
import { keepDebugLicence } from './debug/licence.ts'
import { liveContent } from './live/plugin.ts'
import { compactLook } from './ui-v2/compact-look.ts'
import { compactShellMessages } from './words/compact-packs.ts'
import { automata as words } from './words/plugin.ts'

/**
 * The game's own words (see `words/plugin.ts`), the `?debug` library's licence kept in the game's build, and, with
 * `npm run dev` only, a changed content file taken live (see `live/plugin.ts`).
 * @param options - Project settings shared by the Vite plugins.
 */
export const automata = (options: Parameters<typeof liveContent>[0] = {}): Plugin[] => [
  singleLook(),
  compactLook(),
  compactShellMessages(),
  words(options),
  roomLoader(options),
  keepDebugLicence(),
  definePlaytest(),
  liveContent(options),
]
