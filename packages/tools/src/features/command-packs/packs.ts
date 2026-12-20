import type { Result } from '@automataframework/core'
import type { z } from 'zod'
import { beside } from '../../lib/beside.ts'
import { fail } from '../../lib/result.ts'
import { openPage, MissingBrowser } from '../browser/open.ts'

type Page = {
  goto(url: string): Promise<unknown>
  evaluate<Value, Argument = void>(
    read: (argument: Argument) => Value | Promise<Value>,
    argument?: Argument,
  ): Promise<Value>
  screenshot(): Promise<Uint8Array>
  close(): Promise<void>
}

export type Io = {
  cwd: string
  env: Record<string, string | undefined>
  say(line: string): void
  colour?: boolean
  browser?(): Promise<Page>
}

export type Command = {
  name: string
  tool: string
  summary: string
  input: z.ZodObject
  run(input: never, io: Io): Promise<Result<unknown>>
}

export const packs = [
  {
    name: '@automataframework/build-3d',
    entry: 'index',
    groups: ['environment', 'anatomy', 'asset', 'splats', 'inspect', 'measure'],
  },
  { name: '@automataframework/characters-3d', entry: 'author', groups: ['figure'] },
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
