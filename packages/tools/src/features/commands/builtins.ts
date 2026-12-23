import { bake } from './bake.ts'
import type { Problem, Result } from '@automataframework/core'
import type { z } from 'zod'
import { check } from './check.ts'
import { content } from './content.ts'
import { link } from './link.ts'
import { play } from './play.ts'
import { record } from './record.ts'
import { replay } from './replay.ts'
import { shot } from './shot.ts'
import { smooth } from './smooth.ts'
import { packCommands } from '../command-packs/packs.ts'
import type { Command, Io } from '../command-packs/types.ts'

/** Keeps each command's input and `run` in step while the list holds them all as one type. */
const builtin = <Input extends z.ZodObject>(c: {
  name: string
  tool: string
  summary: string
  input: Input
  run(input: z.infer<Input>, io: Io): Promise<Result<unknown>>
}): Command => c

export const builtins: Command[] = [
  builtin({ name: 'bake', tool: 'bake_figures', ...bake }),
  builtin({ name: 'check', tool: 'check_game', ...check }),
  builtin({ name: 'play', tool: 'play_game', ...play }),
  builtin({ name: 'shot', tool: 'take_screenshot', ...shot }),
  builtin({ name: 'record', tool: 'record_play', ...record }),
  builtin({ name: 'replay', tool: 'replay_plays', ...replay }),
  builtin({ name: 'content', tool: 'list_content', ...content }),
  builtin({ name: 'smooth', tool: 'check_smoothness', ...smooth }),
  builtin({ name: 'link', tool: 'make_link', ...link }),
]

export async function loadCommands(cwd: string): Promise<Command[]> {
  return [...builtins, ...(await packCommands(cwd))]
}

/** A mistake as one line a person can act on. */
export const sayProblem = (p: Problem): string =>
  [p.file && `${p.file}, line ${p.line}:`, p.message, p.fix].filter(Boolean).join(' ')

/** Runs one command for a person or a tool. A wrong input is a plain sentence, never a stack trace. */
export async function runCommand(c: Command, raw: unknown, io: Io): Promise<Result<unknown>> {
  const input = c.input.safeParse(raw)
  if (!input.success) {
    const fix = !builtins.includes(c)
      ? `Try: automata ${c.name} --help`
      : `Try: npm run ${c.name}${c.name === 'check' ? '' : ' -- --help'}`
    return {
      ok: false,
      problems: input.error.issues.map((i) => ({
        file: '',
        line: 0,
        message: `"${i.path.join('.') || 'input'}" is not right: ${i.message}.`,
        fix,
      })),
    }
  }
  return c.run(input.data as never, io)
}
