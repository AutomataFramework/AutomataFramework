import { type SimulationHost, type Problem, replaceContent } from '@automataframework/core'

/** A change to one of the game's content files: `ok` when the game took it, else its mistakes. */
export type ChangeContent = (id: string, text: string) => 'ok' | Problem[]

/**
 * The one port a change comes in by (Ports and Adapters): the plugin's page script and an example's own pane both call
 * it. Checked as any file is (`replaceContent`); a file with a mistake changes nothing.
 */
export const contentPort =
  (own: SimulationHost): ChangeContent =>
  (id, text) => {
    try {
      const changed = replaceContent(id, text, own)
      return changed.ok ? 'ok' : changed.problems
    } catch {
      // The game's files are not in yet: it reads the file itself as it loads, so there is nothing to take or to say.
      return []
    }
  }
