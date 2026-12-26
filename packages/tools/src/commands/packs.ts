import type { Command } from '../lib/command-types.ts'
import { beside } from '../lib/beside.ts'
import { fail } from '../lib/result.ts'
import { openPage, MissingBrowser } from '../play-commands/open.ts'

import type { packs } from '../extensions/configuration.ts'

export async function packCommands(cwd: string, pack: (typeof packs)[number]): Promise<Command[]> {
  const module = await beside<{ commands3D: Command[] }>(cwd, pack.name, pack.entry)
  return (module?.commands3D ?? []).map(({ name, tool, summary, input, run }) => ({
    name,
    tool,
    summary,
    input,
    async run(values, io) {
      try {
        return await run(values, { ...io, browser: io.browser ?? (() => openPage(io.env)) })
      } catch (error) {
        if (!(error instanceof MissingBrowser)) throw error
        return fail([{ file: '', line: 0, message: error.message, fix: '' }])
      }
    },
  }))
}
