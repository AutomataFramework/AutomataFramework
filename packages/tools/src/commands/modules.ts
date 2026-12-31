import { assetCommands } from '../asset-acquire/command.ts'
import { builtinAdapters } from '../asset-acquire/builtin.ts'
import { briefCommand } from '../asset-adapters/image/sprite-brief.ts'
import { prepareCommand, prepareListed } from '../assets/prepare.ts'
import { exportTools } from '../targets/targets.ts'
import { configuration, packs } from '../extensions/configuration.ts'
import { context, type ToolCommand } from '../lib/tool-module.ts'
import type { Command } from '../lib/command-types.ts'
import { packCommands } from './packs.ts'
import { fail, ok } from '../lib/result.ts'
function adapt(command: ToolCommand): Command {
  return {
    ...command,
    async run(input, io) {
      const result = await command.run(input, context(io))
      if (!result.ok)
        return fail([{ file: '', line: 0, message: command.name + ' failed.', fix: JSON.stringify(result.data) ?? '' }])
      return ok(result.files ? { data: result.data, files: result.files } : result.data)
    },
  }
}

export async function commandsFor(cwd: string, builtins: Command[]) {
  const { modules, targets, adapters, claim } = await configuration(cwd, [
    exportTools,
    { name: 'automata', adapters: builtinAdapters },
  ])
  const commands: Command[] = []
  function add(owner: string, command: Command) {
    if (command.tool.startsWith('automata_'))
      throw Error(owner + ': remove the automata_ prefix from ' + command.tool + '.')
    claim('Command', command.name, owner)
    claim('MCP tool', command.tool, owner)
    commands.push(command)
  }
  for (const name of ['dev', 'mcp']) claim('Command', name, 'automata')
  for (const command of builtins)
    add(
      'automata',
      command.name === 'export'
        ? {
            ...command,
            summary: command.summary + ' Targets: ' + targets.map((target) => target.id).join(', ') + '.',
          }
        : command,
    )
  const groups = await Promise.all(
    modules.map(async (module) => {
      const pack = packs.find((candidate) => candidate.name === module.name)
      const installed = pack ? await packCommands(cwd, pack) : []
      return { owner: module.name, commands: [...installed, ...(module.commands ?? []).map(adapt)] }
    }),
  )
  for (const group of groups) for (const command of group.commands) add(group.owner, command)
  function wrap(name: string, create: typeof prepareCommand) {
    const index = commands.findIndex((command) => command.name === name)
    const command = create(cwd, commands[index])
    if (!command) return
    if (index < 0) add('automata', command)
    else commands[index] = command
  }
  wrap('asset brief', briefCommand)
  if (commands.some(({ name }) => name === 'asset brief'))
    for (const command of assetCommands(adapters, prepareListed)) add('automata', command)
  wrap('asset prepare', prepareCommand)
  return commands
}
