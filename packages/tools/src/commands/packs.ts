import type { Command, Io } from '../lib/command-types.ts'
import { beside } from '../lib/beside.ts'
import { fail } from '../lib/result.ts'
import { openPage, MissingBrowser } from '../play-commands/open.ts'

import { figureCommand, type figureFiles, type packs } from '../extensions/configuration.ts'

export async function packCommands(cwd: string, pack: (typeof packs)[number]): Promise<Command[]> {
  type PackCommand = Omit<Command, 'run'> & {
    run(input: unknown, io: Io & { files?: ReturnType<typeof figureFiles> }): ReturnType<Command['run']>
  }
  const module = await beside<{ commands: PackCommand[] }>(cwd, pack.name, pack.entry)
  return (module?.commands ?? []).map(({ name, tool, summary, input, run }) => ({
    name,
    tool,
    summary,
    input,
    async run(values, io) {
      try {
        if (pack.name === '@automataframework/characters') {
          const command = figureCommand(io.cwd, name, values)
          return await run(command.values, { ...io, files: command.files })
        }
        return await run(values, { ...io, browser: io.browser ?? (() => openPage(io.env)) })
      } catch (error) {
        if (!(error instanceof MissingBrowser)) throw error
        return fail([{ file: '', line: 0, message: error.message, fix: '' }])
      }
    },
  }))
}
