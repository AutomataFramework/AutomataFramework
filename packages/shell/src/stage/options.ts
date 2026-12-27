import type { HostPort } from '@automataframework/core'
import type { Messages } from '../words/words.ts'
import type { ExtensionOptions } from './extensions.ts'

/** Configures shell startup, extensions and host services. */
export type StartOptions = ExtensionOptions & {
  host?: HostPort
  prepareLoad?: import('@automataframework/core').PrepareLoad
  /** Read a game file in place of fetch. */
  read?: (path: string) => Promise<Blob>
  /** Where the game goes. The whole page by default. */
  root?: HTMLElement
  /**
   * The game's own words, compiled by Paraglide. Not needed with the framework's Vite plugin (`automata()` from
   * `@automataframework/shell/vite`), which brings a game's `messages/` in by itself.
   */
  messages?: Messages
  /** Which edition this build is, by its id in the episodes file (the first edition when not given). */
  edition?: string
  /** Where the controls strip goes (the bottom of `root` by default); the bar's Full screen takes it too. */
  strip?: HTMLElement
}
