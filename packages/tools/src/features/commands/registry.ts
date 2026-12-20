import { bake } from './bake.ts'
import type { Problem, Result } from '@automataframework/core'
import { Command as Program, CommanderError } from 'commander'
import { createColors } from 'picocolors'
import type { z } from 'zod'
import { check } from './check.ts'
import { content } from './content.ts'
import { link } from './link.ts'
import { play } from './play.ts'
import { record } from './record.ts'
import { replay } from './replay.ts'
import { shot } from './shot.ts'
import { smooth } from './smooth.ts'
import { type Command, type Io, packCommands, packs } from '../command-packs/packs.ts'
export type { Command, Io } from '../command-packs/packs.ts'

/** Keeps each command's input and `run` in step while the list holds them all as one type. */
const builtin = <Input extends z.ZodObject>(c: {
  name: string
  tool: string
  summary: string
  input: Input
  run(input: z.infer<Input>, io: Io): Promise<Result<unknown>>
}): Command => c

const builtins: Command[] = [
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

/** Whether a command's field is an on-or-off flag (`--fix`) rather than one that takes a value (`--ticks 120`). */
function isSwitch(field: z.ZodType): boolean {
  let inner: z.ZodType = field
  while (inner.def.type === 'optional' || inner.def.type === 'default')
    inner = (inner.def as unknown as { innerType: z.ZodType }).innerType
  return inner.def.type === 'boolean'
}

/** Help in plain words: the list of what to do, or one command with its flags. */
const help = (commands: Command[], c?: Command): string =>
  c
    ? [
        `  ${c.name}: ${c.summary}`,
        ...Object.entries(c.input.shape).map(([n, f]) => `    --${n}: ${f.description ?? ''}`),
      ].join('\n')
    : ['What would you like to do?', ...commands.map((one) => `  ${one.name}: ${one.summary}`)].join('\n')

export async function main(args: string[], io: Io): Promise<number> {
  const [group = '', verb] = args
  if (group === 'mcp') {
    const { serve } = await import('./mcp.ts')
    await serve(io)
    return 0
  }
  const commands = await loadCommands(io.cwd)
  if (!group || group === '--help' || group === '-h') return (io.say(help(commands)), 0)
  const pair = commands.find((command) => command.name === `${group} ${verb}`)
  const command = pair ?? commands.find((one) => one.name === group)
  if (!command) {
    const pack = packs.find(({ groups }) => groups.includes(group))
    const available = commands.filter((one) => one.name.startsWith(group + ' '))
    if (pack && !commands.some((one) => pack.groups.includes(one.name.split(' ')[0]!)))
      return (io.say(`Add ${pack.name} to the game to use ${group}.`), 1)
    if (available.length && verb === '--help') return (io.say(help(available)), 0)
    return (
      io.say(
        `There is no command called "${available.length ? args.slice(0, 2).join(' ') : group}".\n${help(commands)}`,
      ),
      1
    )
  }
  const write = (text: string): void => io.say(text.trimEnd())
  const program = new Program('automata ' + command.name)
    .exitOverride()
    .configureOutput({ writeOut: write, writeErr: write })
    .configureHelp({ formatHelp: () => help(commands, command) })
  const fields = Object.entries(command.input.shape)
  for (const [name, field] of fields)
    program.option(isSwitch(field) ? `--${name}` : `--${name} <value>`, field.description ?? '')
  if (group === 'bake' || !builtins.includes(command))
    for (const [name, field] of fields) if (!isSwitch(field)) program.argument(`[${name}]`)
  try {
    program.parse(args.slice(pair ? 2 : 1), { from: 'user' })
  } catch (error) {
    if (!(error instanceof CommanderError)) throw error
    return error.exitCode === 0 ? 0 : 1
  }
  const input = program.opts()
  program.args.forEach((value, index) => {
    input[program.registeredArguments[index]!.name()] = value
  })
  const result = await runCommand(command, input, io)
  if (result.ok) return 0
  const paint = createColors(io.colour === true)
  for (const problem of result.problems) io.say(paint.red(sayProblem(problem)))
  return 1
}
