import { issuesToProblems } from '../lib/issues-to-problems.ts'
import { exportGame } from '../targets/command.ts'
import { mapBake } from '../map-bake/command.ts'
import { bake } from '../export/bake.ts'
import type { Problem, Result } from '@automataframework/core'
import type { z } from 'zod'
import { docs } from './docs.ts'
import { check } from './check.ts'
import { rename } from '../project/references.ts'
import { content } from '../export/content.ts'
import { press } from '../edit/press.ts'
import { edit } from '../edit/edit.ts'
import { link } from '../export/link.ts'
import { team } from '../team/command.ts'
import { play } from '../play-commands/play.ts'
import { record } from '../play-commands/record.ts'
import { replay } from '../play-commands/replay.ts'
import { shot } from '../play-commands/shot.ts'
import { smooth } from '../play-commands/smooth.ts'
import { playtestCommands } from '../playtest/commands/commands.ts'
import { commandsFor } from './modules.ts'
import { create, remove } from '../project/content.ts'
import { scaffold } from './scaffold.ts'
import type { Command, Io } from '../lib/command-types.ts'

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
  builtin({ name: 'map bake', tool: 'map_bake', ...mapBake }),
  builtin({ name: 'check', tool: 'check_game', ...check }),
  builtin({ name: 'play', tool: 'play_game', ...play }),
  builtin({ name: 'shot', tool: 'take_screenshot', ...shot }),
  builtin({ name: 'record', tool: 'record_play', ...record }),
  builtin({ name: 'replay', tool: 'replay_plays', ...replay }),
  builtin({ name: 'content', tool: 'list_content', ...content }),
  builtin({ name: 'edit', tool: 'edit_content', ...edit }),
  builtin({ name: 'press', tool: 'press_action', ...press }),
  builtin({ name: 'create', tool: 'create_content', ...create }),
  builtin({ name: 'delete', tool: 'delete_content', ...remove }),
  builtin({ name: 'new', tool: 'scaffold_code', ...scaffold }),
  builtin({ name: 'rename', tool: 'rename_content', ...rename }),
  builtin({ name: 'smooth', tool: 'check_smoothness', ...smooth }),
  builtin({ name: 'export', tool: 'export_game', ...exportGame }),
  builtin({ name: 'docs', tool: 'search_docs', ...docs }),
  builtin({ name: 'link', tool: 'make_link', ...link }),
  builtin({ name: 'team', tool: 'show_team', ...team }),
  ...playtestCommands.map(builtin),
]

export const isBuiltin = (command: Command) => builtins.some((one) => one.name === command.name)

function withCommands(io: Io, commands: readonly Command[]): Io {
  return {
    ...io,
    command(name) {
      const target = commands.find((candidate) => candidate.name === name)
      if (!target || name === 'press') return undefined
      return (values) => runCommand(target, values, this)
    },
  }
}

/**
 * Loads the commands available in a project.
 * @param cwd - Game project directory.
 */
export async function loadCommands(cwd: string): Promise<Command[]> {
  const commands = await commandsFor(cwd, builtins)
  function bind(item: Command): Command {
    if (!['check', 'press', 'export', 'asset fetch', 'asset generate', 'inspect'].includes(item.name)) return item
    return { ...item, run: (input, io) => item.run(input, withCommands(io, commands)) }
  }
  return commands.map(bind)
}

// Direct callers of the package entry have no CLI or MCP session to supply the open list.
/** Checks a project with its configured commands. */
export const checkProject: typeof check = {
  ...check,
  async run(input, io) {
    return check.run(input, withCommands(io, await loadCommands(io.cwd)))
  },
}
/** Exports a game with its project commands enabled. */
export const exportProject: typeof exportGame = {
  ...exportGame,
  async run(input, io) {
    return exportGame.run(input, withCommands(io, await loadCommands(io.cwd)))
  },
}

/** A mistake as one line a person can act on. */
export const sayProblem = (p: Problem): string =>
  [p.file && `${p.file}, line ${p.line}:`, p.message, p.fix].filter(Boolean).join(' ')

/** Runs one command for a person or a tool. A wrong input is a plain sentence, never a stack trace. */
export async function runCommand(c: Command, raw: unknown, io: Io): Promise<Result<unknown>> {
  const input = c.input.safeParse(raw)
  if (!input.success) {
    const fix = !isBuiltin(c)
      ? `Try: automata ${c.name} --help`
      : `Try: npm run ${c.name}${c.name === 'check' ? '' : ' -- --help'}`
    return {
      ok: false,
      problems: issuesToProblems('', input.error.issues, () => 0).map(({ file, line, path, message }) => ({
        file,
        line,
        message: `"${path.join('.') || 'input'}" is not right: ${message}.`,
        fix,
      })),
    }
  }
  return c.run(input.data as never, io)
}
