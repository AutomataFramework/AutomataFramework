import { mouthCommand, type LoudnessMarkers } from './mouth.ts'
import { nodeFolder } from '../lib/node-folder.ts'
import type { Command, Io } from '../lib/command-types.ts'
import { beside } from '../lib/beside.ts'
import { fail } from '../lib/result.ts'
import { openPage, MissingBrowser } from '../play-commands/open.ts'

import { figureCommand, type figureFiles, type packs } from '../extensions/configuration.ts'

export async function packCommands(cwd: string, pack: (typeof packs)[number]): Promise<Command[]> {
  type PackCommand = Omit<Command, 'run'> & {
    run(
      input: unknown,
      io: Io & { files?: ReturnType<typeof figureFiles> | ReturnType<typeof nodeFolder> },
    ): ReturnType<Command['run']>
  }
  const module = await beside<{ commands: PackCommand[]; loudnessMarkers?: LoudnessMarkers }>(
    cwd,
    pack.name,
    pack.entry,
  )
  const commands = (module?.commands ?? []).map<Command>(({ name, tool, summary, input, run }) => ({
    name,
    tool,
    summary,
    input,
    async run(values, io) {
      if (pack.name === '@automataframework/characters') {
        let command
        try {
          command = figureCommand(io.cwd, name, values)
        } catch (error) {
          if (!(error instanceof Error)) throw error
          return fail([{ file: '', line: 0, message: error.message, fix: '' }])
        }
        return run(command.values, { ...io, files: command.files })
      }
      try {
        const context = { ...io, files: nodeFolder(io.cwd), browser: io.browser ?? (() => openPage(io.env)) }
        return await run(values, context)
      } catch (error) {
        if (!(error instanceof MissingBrowser)) throw error
        return fail([{ file: '', line: 0, message: error.message, fix: '' }])
      }
    },
  }))
  if (module?.loudnessMarkers) commands.push(mouthCommand(module.loudnessMarkers))
  return commands
}
