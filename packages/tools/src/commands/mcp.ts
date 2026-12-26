import { watch } from 'node:fs'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { ListToolsRequestSchema, CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js'
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js'
import type { Transport } from '@modelcontextprotocol/sdk/shared/transport.js'
import { z } from 'zod'
import type { Command, Io } from '../lib/command-types.ts'
import { loadCommands, runCommand, sayProblem } from './builtins.ts'

function descriptions(commands: Command[]) {
  return commands.map((command) => ({
    name: command.tool,
    description: command.summary,
    inputSchema: { ...z.toJSONSchema(command.input, { io: 'input', unrepresentable: 'any' }), type: 'object' as const },
  }))
}

export async function mcpServer(io: Omit<Io, 'say'>) {
  let commands = await loadCommands(io.cwd)
  let tools = descriptions(commands)
  const server = new Server({ name: 'automata', version: '0.0.1' }, { capabilities: { tools: { listChanged: true } } })
  server.setRequestHandler(ListToolsRequestSchema, async () => ({ tools }))
  server.setRequestHandler(CallToolRequestSchema, async ({ params }) => {
    const command = commands.find((candidate) => candidate.tool === params.name)
    if (!command) return { isError: true, content: [{ type: 'text', text: 'Unknown tool ' + params.name }] }
    const said: string[] = []
    const result = await runCommand(command, params.arguments ?? {}, { ...io, say: (line) => said.push(line) })
    const words = result.ok ? said : [...said, ...result.problems.map(sayProblem)]
    const content =
      result.ok && command.name === 'export' ? [] : [{ type: 'text' as const, text: words.join('\n') || 'Done.' }]
    if (result.ok && result.value !== undefined && result.value !== null)
      content.push({ type: 'text', text: JSON.stringify(result.value, null, 2) })
    return { content, isError: !result.ok }
  })
  async function refresh() {
    const next = await loadCommands(io.cwd)
    const list = descriptions(next)
    const changed = JSON.stringify(list) !== JSON.stringify(tools)
    commands = next
    tools = list
    if (changed && server.transport) await server.sendToolListChanged()
  }
  let timer: ReturnType<typeof setTimeout>
  let pending = Promise.resolve()
  const watcher = watch(io.cwd, { recursive: true, persistent: false }, (_, path) => {
    if (
      !path ||
      !/(?:\.[cm]?[jt]s$|^(?:public[\\/]automata\.json|extensions(?:[\\/]|$)))/.test(path) ||
      /(^|[\\/])(node_modules|\.git)[\\/]/.test(path)
    )
      return
    clearTimeout(timer)
    timer = setTimeout(() => {
      pending = pending.then(refresh).catch((error) => console.error(String(error)))
    }, 50)
  })
  watcher.on('error', (error) => console.error(String(error)))
  // oxlint-disable-next-line unicorn/prefer-add-event-listener -- the SDK exposes only this close callback
  server.onclose = () => {
    clearTimeout(timer)
    watcher.close()
  }
  return server
}

export async function serve(io: Omit<Io, 'say'>, transport: Transport = new StdioServerTransport()): Promise<void> {
  const server = await mcpServer(io)
  await server.connect(transport)
}
