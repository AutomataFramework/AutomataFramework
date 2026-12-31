import { expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { prepareListed } from '../../../../src/assets/prepare.ts'
import { assetCommands } from '../../../../src/asset-acquire/command.ts'
import { runCommand } from '../../../../src/commands/builtins.ts'
import { mcpServer } from '../../../../src/commands/mcp.ts'
import { game, paid, pick, raw, state, studio } from '../../../lib/adapters.ts'
import { asWritten } from '../../../lib/tools.ts'

test('T-11 fetch prepares a licensed texture and passes check', async () => {
  using project = game()
  await project.brief()
  const result = await project.run(...pick)
  expect(result.code, result.said).toBe(0)
  const source = project.read('SOURCE.md')
  expect(source).toContain('licensed')
  expect(source).toContain('LICENSE: CC0-1.0. Library https://library.test/oak fetched 2026-05-06.')
  expect(JSON.parse(project.read(state)).status).toBe('prepared')
  expect((await asWritten(project.cwd, ['check'])).code).toBe(0)
})
test('T-12 generated files stay in intake until permission is supplied', async () => {
  using project = game()
  await project.brief()
  const first = await project.run(...paid)
  expect(first.said).toContain('Saved ' + raw + '. Prepare it with: automata asset prepare ')
  expect(existsSync(project.path('SOURCE.md'))).toBe(false)
  project.requests.length = 0
  const second = await project.run('generate', 'oak', '--clearance', 'Approved for commercial use {date}.')
  expect(second.code, second.said).toBe(0)
  expect(project.read('SOURCE.md')).toContain('generated')
  expect(project.read('SOURCE.md')).toContain('Approved for commercial use 2026-05-06.')
  expect(project.requests).toHaveLength(0)
})
test('T-13 MCP runs the same fetch and generate commands as the CLI', async () => {
  using project = game()
  await project.brief()
  const [local, remote] = InMemoryTransport.createLinkedPair()
  const server = await mcpServer(project.io)
  const client = new Client({ name: 'test', version: '1' })
  await server.connect(remote)
  await client.connect(local)
  try {
    const list = await client.listTools()
    const fields = [
      'brief',
      'adapter',
      'pick',
      'query',
      'model',
      'seed',
      'input',
      'remesh',
      'confirm',
      'clearance',
      'rig',
      'estimate',
      'dryRun',
      'skipStock',
      'again',
    ]
    for (const name of ['asset_fetch', 'asset_generate']) {
      const tool = list.tools.find((item) => item.name === name)!
      const properties = tool.inputSchema.properties! as Record<string, { description?: string; pattern?: string }>
      expect(Object.keys(properties)).toEqual(fields)
      for (const field of fields) expect(properties[field]?.description).toBeTruthy()
      expect(properties.brief?.pattern).toBe(String.raw`^[\w-]+(?:\.[\w-]+)?$`)
    }
    const invoke = async (name: string, values: object) => {
      const response = await client.callTool({ name, arguments: { brief: 'oak', ...values } })
      const content = response.content as { text: string }[]
      expect(response.isError, content[0]?.text).toBe(false)
      return content
    }
    expect((await invoke('asset_fetch', {}))[0]?.text).toBe((await project.run('fetch', 'oak')).said)
    const generated = await invoke('asset_generate', { skipStock: true, confirm: 0.25 })
    expect(JSON.parse(generated[1]!.text)).toMatchObject({
      adapter: 'studio',
      files: [raw],
      prepared: false,
      costUsd: 0.25,
    })
    expect(generated[0]?.text).toBe((await project.run(...paid)).said)
    const fetched = await invoke('asset_fetch', { pick: 'library:oak' })
    expect(JSON.parse(fetched[1]!.text)).toMatchObject({ adapter: 'library', prepared: true })
  } finally {
    await client.close()
    await server.close()
  }
})

test('the model budget precedes check and a failed check leaves the delivery recoverable', async () => {
  using project = game()
  await project.brief('prop')
  const calls: string[] = []
  const lines: string[] = []
  const failure = {
    ok: false as const,
    problems: [{ file: 'game.json', line: 2, message: 'Missing item.', fix: 'Add it.' }],
  }
  const adapter = { ...studio, capabilities: ['model3D' as const] }
  const command = assetCommands([adapter], prepareListed).find((item) => item.name === 'asset generate')!
  project.network['files.test/oak'] = () => new Response('glTF')
  const result = await runCommand(
    command,
    { brief: 'oak', confirm: 0.25, rig: true, remesh: 200, clearance: 'Permission {date}' },
    {
      ...project.io,
      say: (line) => lines.push(line),
      command: (name) => async () => {
        calls.push(name)
        if (name === 'asset budget') lines.push('budget report')
        return name === 'check' ? failure : { ok: true, value: 'budget report' }
      },
    },
  )
  expect(result).toEqual(failure)
  expect(calls).toEqual(['asset prepare', 'asset budget', 'check'])
  expect(lines).toEqual(['budget report'])
  expect(await project.requests[0]!.json()).toMatchObject({ rig: true, remesh: 200 })
  expect(JSON.parse(project.read('intake/.acquire/oak.prop.json')).status).toBe('fetched')
})
test.each([
  ['ID3', 'mp3'],
  ['OggS', 'ogg'],
])('audio magic %s chooses the raw extension and prepare path', async (magic, suffix) => {
  using project = game()
  await project.brief('emitter')
  const adapter = { ...studio, capabilities: ['sound' as const] }
  project.network['files.test/oak'] = () => new Response(magic)
  const command = assetCommands([adapter], prepareListed).find((item) => item.name === 'asset generate')!
  const lines: string[] = []
  const result = await runCommand(
    command,
    { brief: 'oak', confirm: 0.25 },
    { ...project.io, say: (line) => lines.push(line) },
  )
  const file = 'intake/sounds/oak.' + suffix
  expect(result).toMatchObject({ ok: true, value: { files: [file] } })
  expect(lines.join(' ')).toContain('automata asset prepare ' + file)
  expect(project.read(file)).toBe(magic)
})
