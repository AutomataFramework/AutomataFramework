import { Command as Program, CommanderError } from 'commander'
import { createColors } from 'picocolors'
import type { z } from 'zod'
import { packs } from '../extensions/configuration.ts'
import type { Command, Io } from '../lib/command-types.ts'
import { isBuiltin, loadCommands, runCommand, sayProblem } from './builtins.ts'
export { loadCommands }
export type { Command, Io }

/** Whether a command's field is an on-or-off flag (`--fix`) rather than one that takes a value (`--ticks 120`). */
function isSwitch(field: z.ZodType): boolean {
  let inner: z.ZodType = field
  while (inner.def.type === 'optional' || inner.def.type === 'default')
    inner = (inner.def as unknown as { innerType: z.ZodType }).innerType
  return inner.def.type === 'boolean'
}

const optionName = (name: string) =>
  ({
    codeReviewed: 'code-reviewed',
    dryRun: 'dry-run',
    skipStock: 'skip-stock',
    forkEvery: 'fork-every',
    branchSeconds: 'branch-seconds',
  })[name] ?? name

/** Help in plain words: the list of what to do, or one command with its flags. */
const help = (commands: Command[], c?: Command): string =>
  c
    ? [
        `  ${c.name}: ${c.summary}`,
        ...Object.entries(c.input.shape).map(([n, f]) => `    --${optionName(n)}: ${f.description ?? ''}`),
      ].join('\n')
    : ['What would you like to do?', ...commands.map((one) => `  ${one.name}: ${one.summary}`)].join('\n')

/**
 * Runs the command line with the supplied input and output services.
 * @param args - Command name and arguments.
 * @param io - Command environment and output.
 */
export async function main(args: string[], io: Io): Promise<number> {
  const [group = '', verb] = args
  if (group === 'dev') return (await import('../dev/command.ts')).dev(args.slice(1), io)
  if (group === 'mcp') {
    const { serve } = await import('./mcp.ts')
    await serve(io)
    return 0
  }
  let commands: Command[]
  try {
    commands = await loadCommands(io.cwd)
  } catch (error) {
    io.say(String(error))
    return 1
  }
  if (!group || group === '--help' || group === '-h')
    return (io.say(help(commands) + '\n  dev: Preview a game on this computer or another device.'), 0)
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
    program.option(isSwitch(field) ? `--${optionName(name)}` : `--${optionName(name)} <value>`, field.description ?? '')
  if (group === 'export') program.argument('[target]')
  else if (['bake', 'rename', 'press', 'create', 'delete', 'new'].includes(group) || !isBuiltin(command))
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
  if (result.ok) {
    if (['content', 'create', 'delete', 'press', 'export'].includes(group)) io.say(JSON.stringify(result.value))
    return 0
  }
  const paint = createColors(io.colour === true)
  for (const problem of result.problems) io.say(paint.red(sayProblem(problem)))
  return 1
}
