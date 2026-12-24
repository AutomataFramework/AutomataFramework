import type { Command } from '../lib/command-types.ts'
import { beside } from '../lib/beside.ts'
import { fail } from '../lib/result.ts'
import { openPage, MissingBrowser } from '../play-commands/open.ts'

export const packs = [
  {
    name: '@automataframework/build-3d',
    entry: 'index',
    groups: ['environment', 'anatomy', 'asset', 'splats', 'inspect', 'measure'],
  },
  { name: '@automataframework/characters-3d', entry: 'author', groups: ['figure', 'validate-template'] },
]

export async function packCommands(cwd: string): Promise<Command[]> {
  const modules = await Promise.all(packs.map(({ name, entry }) => beside<{ commands3D: Command[] }>(cwd, name, entry)))
  return modules
    .flatMap((pack) => pack?.commands3D ?? [])
    .map(({ name, tool, summary, input, run }) => ({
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
