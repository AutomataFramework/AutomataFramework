import { bake } from './bake.ts'
import type { Problem, Result } from '@automataframework/core'
import { Command as Program, CommanderError } from 'commander'
import { createColors } from 'picocolors'
import { z } from 'zod'
import { check } from './check.ts'
import { content } from './content.ts'
import { link } from './link.ts'
import { play } from './play.ts'
import { record } from './record.ts'
import { replay } from './replay.ts'
import { shot } from './shot.ts'
import { smooth } from './smooth.ts'

/** What a command reaches outside itself: the game's folder, the environment, and where its words go. */
export type Io = {
  cwd: string
  env: Record<string, string | undefined>
  say(line: string): void
  /** True when the words go to a terminal that shows colour: problems are then red. */
  colour?: boolean
}

/**
 * One thing the tools do. The command line and the MCP server are both built from `commands`, so a tool that is not
 * also a command cannot exist. `run` says its plain words through `io` and returns what it found.
 */
export type Command = {
  name: string
  tool: string
  summary: string
  input: z.ZodObject
  run(input: never, io: Io): Promise<Result<unknown>>
}

/** Keeps each command's input and `run` in step while the list holds them all as one type. */
const command = <Input extends z.ZodObject>(c: {
  name: string
  tool: string
  summary: string
  input: Input
  run(input: z.infer<Input>, io: Io): Promise<Result<unknown>>
}): Command => c

export const commands: Command[] = [
  command({ name: 'bake', tool: 'bake_figures', ...bake }),
  command({ name: 'check', tool: 'check_game', ...check }),
  command({ name: 'play', tool: 'play_game', ...play }),
  command({ name: 'shot', tool: 'take_screenshot', ...shot }),
  command({ name: 'record', tool: 'record_play', ...record }),
  command({ name: 'replay', tool: 'replay_plays', ...replay }),
  command({ name: 'content', tool: 'list_content', ...content }),
  command({ name: 'smooth', tool: 'check_smoothness', ...smooth }),
  command({ name: 'link', tool: 'make_link', ...link }),
]

/** A mistake as one line a person can act on. */
export const sayProblem = (p: Problem): string =>
  [p.file && `${p.file}, line ${p.line}:`, p.message, p.fix].filter(Boolean).join(' ')

/** Runs one command for a person or a tool. A wrong input is a plain sentence, never a stack trace. */
export async function runCommand(c: Command, raw: unknown, io: Io): Promise<Result<unknown>> {
  const input = c.input.safeParse(raw)
  if (!input.success) {
    const fix = `Try: npm run ${c.name}${c.name === 'check' ? '' : ' -- --help'}`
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

/** Whether a command's field is an on-or-off flag (`--fix`) rather than one that takes a value (`--ticks 120`). */
function isSwitch(field: z.ZodType): boolean {
  let inner: z.ZodType = field
  while (inner.def.type === 'optional' || inner.def.type === 'default')
    inner = (inner.def as unknown as { innerType: z.ZodType }).innerType
  return inner.def.type === 'boolean'
}

/** Help in plain words: the list of what to do, or one command with its flags. */
const help = (c?: Command): string =>
  c
    ? [
        `  ${c.name}: ${c.summary}`,
        ...Object.entries(c.input.shape).map(([n, f]) => `    --${n}: ${f.description ?? ''}`),
      ].join('\n')
    : ['What would you like to do?', ...commands.map((one) => `  ${one.name}: ${one.summary}`)].join('\n')

/**
 * The `automata` command line, built from `commands` with commander, so each command and flag is the registry's.
 * Exit code 0 when the command found nothing wrong.
 */
export async function main(args: string[], io: Io): Promise<number> {
  if (args[0] === 'mcp') {
    const { serve } = await import('./mcp.ts')
    await serve(commands)
    return 0
  }
  if (args.length === 0) return (io.say(help()), 0)
  const write = (text: string): void => io.say(text.trimEnd())
  let code = 0
  const program = new Program('automata')
    .exitOverride()
    .configureOutput({ writeOut: write, writeErr: write })
    .configureHelp({ formatHelp: () => help() })
  for (const c of commands) {
    const one = program
      .command(c.name)
      .description(c.summary)
      .configureHelp({ formatHelp: () => help(c) })
    for (const [name, field] of Object.entries(c.input.shape))
      one.option(isSwitch(field) ? `--${name}` : `--${name} <value>`, field.description ?? '')
    one.action(async (flags: Record<string, unknown>) => {
      const result = await runCommand(c, flags, io)
      if (result.ok) return
      const paint = createColors(io.colour === true)
      for (const p of result.problems) io.say(paint.red(sayProblem(p)))
      code = 1
    })
  }
  const known = args[0]?.startsWith('-') || commands.some((c) => c.name === args[0])
  if (!known) return (io.say(`There is no command called "${args[0]}".\n${help()}`), 1)
  try {
    await program.parseAsync(
      args[0] === 'bake' && args[1] && !args[1].startsWith('-') ? ['bake', '--id', ...args.slice(1)] : args,
      { from: 'user' },
    )
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error
    return error.exitCode === 0 ? 0 : 1
  }
  return code
}
