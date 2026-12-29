import { copyShared } from '../../../create-automata/src/lib/shared.ts'
// Runs a command the two ways a person or an agent can: the command line, and the MCP server.
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { main } from '../../src/commands/registry.ts'
import { mcpServer } from '../../src/commands/mcp.ts'

// Bun and Playwright both run these helpers, so the repo is found from the file's own address.
const repo = fileURLToPath(new URL('../../../../', import.meta.url))

/**
 * A copy of the template game. It sits inside the repo so its imports of
 * `@automataframework/*` reach the packages' own source, the same copies the tools use. Its own tsconfig would hide
 * the repo's paths to that source, so it goes.
 */
export function templateGame(): string {
  // Node refuses to load a TypeScript config below node_modules.
  const root = join(repo, 'dist', 'automata-tests')
  mkdirSync(root, { recursive: true })
  const dir = mkdtempSync(join(root, 'game-'))
  cpSync(join(repo, 'packages', 'create-automata', 'template'), dir, { recursive: true })
  copyShared(dir)
  rmSync(join(dir, 'tsconfig.json'))
  for (const file of ['public/automata.json', 'package.json']) {
    const path = join(dir, file)
    writeFileSync(path, readFileSync(path, 'utf8').replaceAll('__ID__', 'my-game').replaceAll('__TITLE__', 'My game'))
  }
  return dir
}

/** Makes the game's own code name these triggers, as a game does when it fires them by hand. */
export function fires(dir: string, ...names: string[]): void {
  writeFileSync(join(dir, 'src', 'triggers.ts'), `export const triggers = ${JSON.stringify(names)}\n`)
}

type Env = Record<string, string | undefined>

/** The command line, as `npm run <name> -- <args>` runs it. */
export async function asWritten(cwd: string, args: string[], env: Env = {}): Promise<{ code: number; said: string }> {
  const said: string[] = []
  const code = await main(args, { cwd, env, say: (line) => said.push(line) })
  return { code, said: said.join('\n') }
}

const form = 'This file is not in the standard form.'
/**
 * Tests write their games by hand. When the standard form is all that a game lacks, it is saved that way and checked
 * again. A game with another mistake keeps its own lines, and only the words about the form go.
 */
async function handWritten<Result extends { said: string }>(
  check: () => Promise<Result>,
  ...[cwd, args, env]: Parameters<typeof asWritten>
) {
  const first = await check()
  if (!first.said.includes(form)) return first
  if ((await asWritten(cwd, [...args, '--write'], env)).code === 0) return check()
  const said = first.said.split('\n').filter((line) => !line.includes(form))
  return { ...first, said: said.join('\n') }
}

/** `asWritten`, for a game whose files are written by hand. */
export async function cli(cwd: string, args: string[], env: Env = {}): Promise<{ code: number; said: string }> {
  const run = () => asWritten(cwd, args, env)
  return args[0] === 'check' && !args.includes('--write') ? handWritten(run, cwd, args, env) : run()
}

export async function client(cwd: string, env: Env = {}): Promise<Client> {
  const [clientSide, serverSide] = InMemoryTransport.createLinkedPair()
  const server = await mcpServer({ cwd, env })
  await server.connect(serverSide)
  const connected = new Client({ name: 'test', version: '1' })
  await connected.connect(clientSide)
  return connected
}

export async function toolNames(cwd = process.cwd()): Promise<string[]> {
  const connected = await client(cwd)
  const { tools } = await connected.listTools()
  await connected.close()
  return tools.map((tool) => tool.name)
}

/** One MCP tool call. `said` is all of the tool's text. */
export async function mcp(
  cwd: string,
  tool: string,
  input: Record<string, unknown> = {},
  env: Env = {},
): Promise<{ error: boolean; said: string }> {
  const run = () => callTool(cwd, tool, input, env)
  return tool === 'check_game' ? handWritten(run, cwd, ['check'], env) : run()
}
async function callTool(cwd: string, tool: string, input: Record<string, unknown>, env: Env) {
  const connected = await client(cwd, env)
  const result = await connected.callTool({ name: tool, arguments: input }, undefined, { timeout: 120_000 })
  await connected.close()
  const content = result.content as { type: string; text: string }[]
  return { error: result.isError === true, said: content.map((part) => part.text).join('\n') }
}
