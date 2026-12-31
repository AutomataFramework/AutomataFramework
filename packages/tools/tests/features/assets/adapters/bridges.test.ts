import { expect, test } from 'bun:test'
import { mkdirSync, readFileSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { InMemoryTransport } from '@modelcontextprotocol/sdk/inMemory.js'
import { Server } from '@modelcontextprotocol/sdk/server/index.js'
import { CallToolRequestSchema, type CallToolResult } from '@modelcontextprotocol/sdk/types.js'
import { context, withBridges } from '../../../../src/asset-acquire/outside.ts'
import { readBrief } from '../../../../src/asset-adapters/brief.ts'
import { meter } from '../../../../src/asset-adapters/spend.ts'
import { loadAdapterSettings } from '../../../../src/asset-adapters/settings.ts'
import { game, image, paid, raw, state, token } from '../../../lib/adapters.ts'

type Project = ReturnType<typeof game>
const cli = { kind: 'cli', capabilities: ['pbr'], command: ['paint', '--json'], perCallUsd: 0.25 }
const mcp = {
  kind: 'mcp',
  capabilities: ['pbr'],
  perCallUsd: 0.25,
  server: { command: ['draw', '--stdio'] },
  tool: 'render',
  arguments: {
    text: '{prompt}',
    nested: [{ subject: '{subject}' }, '{seed}/{longest}/{language}/{manner}/{seconds}/{triangles}', true, null, 3],
  },
}
const provenance = {
  provider: 'brush',
  model: null,
  sourceUrl: null,
  license: 'proprietary',
  prompt: 'oak',
  seed: 7,
  costUsd: 0.25,
}
const generate = [...paid, '--adapter', 'brush', '--seed', '7']

function configure(project: Project, adapters: object) {
  project.io.env.XDG_CONFIG_HOME = project.cwd
  mkdirSync(project.path('automata'), { recursive: true })
  writeFileSync(project.path('automata/adapters.json'), JSON.stringify({ format: 1, adapters }), { mode: 0o600 })
}

function setup(project: Project) {
  const settings = loadAdapterSettings(project.cwd, project.io.env, [])
  const io = { ...project.io, say() {} }
  const [adapter] = withBridges(io, settings, [])
  const host = context(
    io,
    settings,
    adapter!,
    'pbr',
    (usd) => project.charges.push(usd),
    () => {},
  )
  return { adapter: adapter!, host }
}

function stdout(result: object) {
  return { code: 0, output: 'working\n' + JSON.stringify(result) + '\n  \n' }
}

test('T-17 global bridges join adapter order, estimates and project exclusions', async () => {
  using project = game()
  await project.brief()
  configure(project, { brush: cli, ink: mcp })
  const list = await project.run('adapters')
  expect(list.said).toContain('brush  pbr  subscription-cli  paid  ready')
  expect(list.said).toContain('ink  pbr  mcp  paid  ready')
  project.settings({ off: ['brush', 'studio'] })
  expect((await project.run('adapters')).said).toContain('brush  pbr  subscription-cli  paid  off')
  expect(JSON.parse((await project.run('generate', 'oak', '--estimate')).said)).toMatchObject({
    adapter: 'ink',
    estimateUsd: 0.25,
  })
  configure(project, { studio: mcp })
  expect((await project.run('adapters')).said).toContain('studio is already registered')
})

test('T-17 reject project bridges, unsafe names and unknown nested placeholders before connecting', async () => {
  using project = game()
  project.settings({ adapters: { brush: cli, ink: mcp } })
  expect((await project.run('adapters')).said).toContain('automata.adapters.json')
  project.settings({})
  configure(project, { '../escape': cli })
  expect((await project.run('adapters')).said).toContain('bridge name')
  configure(project, { ink: { ...mcp, arguments: { layers: [{ text: 'paint {bogus}' }] } } })
  expect(() => loadAdapterSettings(project.cwd, project.io.env, [])).toThrow('{bogus}')
  expect((await project.run('adapters')).said).toContain('{bogus}')
})

test('T-17 CLI charges before one JSON request and reads relative and absolute output paths', async () => {
  using project = game()
  await project.brief()
  await project.brief('normal')
  configure(project, { brush: cli })
  const { adapter, host } = setup(project)
  const brief = readBrief(project.cwd, 'oak')
  const options = { seed: 7, inputs: [] }
  const outputFolder = project.path('intake/.acquire/bridge-brush-7')
  let calls = 0
  project.outside.start = async (command, input, processOptions) => {
    calls++
    expect(project.charges).toEqual([0.25])
    expect(command).toEqual(cli.command)
    expect(input).toBe(JSON.stringify({ format: 1, operation: 'generate', brief, options, outputFolder }) + '\n')
    expect(processOptions.cwd).toBe(project.path('intake/.acquire'))
    const absolute = join(outputFolder, 'normal.png')
    writeFileSync(join(outputFolder, 'oak.png'), image)
    writeFileSync(absolute, 'second')
    return stdout({
      files: [
        { class: 'albedo', path: 'oak.png' },
        { class: 'normal', path: absolute },
      ],
      provenance,
    })
  }
  expect(adapter.estimateCost?.(brief, options, host)).toBe(0.25)
  const result = await adapter.generate(brief, options, host)
  expect(calls).toBe(1)
  expect(result.provenance).toEqual(provenance)
  expect(result.files.map((file) => file.bytes)).toEqual([Buffer.from(image), Buffer.from('second')])
})

test('T-17 stock search validates the last line and passes query options without a charge', async () => {
  using project = game()
  await project.brief()
  configure(project, { brush: { ...cli, source: 'stock' } })
  const item = { id: 'oak', title: 'Wood', sourceUrl: 'https://files.test/oak', license: 'CC0-1.0' }
  const search = () => project.run('fetch', 'oak', '--adapter', 'brush', '--query', 'wood')
  project.outside.start = async (_, input) => {
    expect(input).toEndWith('\n')
    expect(JSON.parse(input)).toMatchObject({
      format: 1,
      operation: 'search',
      brief: { id: 'oak' },
      options: { words: 'wood', limit: 5 },
      outputFolder: project.path('intake/.acquire/bridge-brush-0'),
    })
    return stdout({ candidates: [item] })
  }
  expect((await search()).said).toContain('brush:oak  Wood  CC0-1.0  https://files.test/oak')
  project.outside.start = async () => stdout({ candidates: [{ ...item, title: 12 }] })
  expect((await search()).code).toBe(1)
})

test('T-17 CLI failure reports the exit code and redacts the first 200 characters', async () => {
  using project = game()
  await project.brief()
  configure(project, { brush: cli })
  project.outside.start = async () => ({ code: 9, output: token + 'x'.repeat(220) })
  expect((await project.run(...generate)).said).toBe(
    'brush stopped with code 9. [secret]' + 'x'.repeat(200 - token.length),
  )
})

test.each(['relative', 'absolute', 'link', 'folder', 'parent'])(
  'T-17 reject %s output escapes and even links back inside',
  async (kind) => {
    using project = game()
    await project.brief()
    configure(project, { brush: cli })
    project.outside.start = async (_, input) => {
      const { outputFolder } = JSON.parse(input)
      const outside = join(outputFolder, '../outside.png')
      writeFileSync(outside, image)
      let path = kind === 'absolute' ? outside : '../outside.png'
      if (kind === 'link' || kind === 'parent') {
        mkdirSync(join(outputFolder, 'real'))
        writeFileSync(join(outputFolder, 'real/file.png'), image)
        symlinkSync(join(outputFolder, 'real'), join(outputFolder, 'alias'), 'junction')
        writeFileSync(join(outputFolder, 'file.png'), image)
        path = kind === 'link' ? 'alias/file.png' : 'alias/../file.png'
      }
      return stdout({ files: [{ class: 'albedo', path }], provenance })
    }
    if (kind === 'folder') {
      mkdirSync(project.path('intake/.acquire'))
      symlinkSync(project.path('public'), project.path('intake/.acquire/bridge-brush-7'), 'junction')
    }
    const result = await project.run(...generate)
    expect(result.code).toBe(1)
    expect(result.said).toMatch(/inside the output folder|symbolic links/)
  },
)

test.each(['intake', 'intake/.acquire'])('T-17 refuse a linked %s before starting the program', async (path) => {
  using project = game()
  configure(project, { brush: cli })
  const { adapter, host } = setup(project)
  const brief = {
    id: 'oak',
    capability: 'pbr',
    subject: 'oak',
    prompt: 'oak',
    request: {},
    outputs: [{ class: 'albedo', file: raw }],
    budget: {},
    size: {},
    must: [],
    mustNot: [],
  } as const
  if (path !== 'intake') mkdirSync(project.path('intake'), { recursive: true })
  symlinkSync(project.path('public'), project.path(path), 'junction')
  await expect(adapter.generate(brief, { seed: 7, inputs: [] }, host)).rejects.toThrow('symbolic links')
  expect(project.commands).toHaveLength(0)
  expect(project.charges).toHaveLength(0)
})

const data = Buffer.from(image).toString('base64')
const picture = { type: 'image', data, mimeType: 'image/png' } as const
const resource = { type: 'resource', resource: { uri: 'https://files.test/oak', blob: data } } as const

function serve(project: Project, result: CallToolResult) {
  const calls: unknown[] = []
  const connections: unknown[] = []
  let closed = 0
  project.outside.connect = async (options) => {
    connections.push(options)
    const [local, remote] = InMemoryTransport.createLinkedPair()
    const server = new Server({ name: 'brush', version: '1' }, { capabilities: { tools: {} } })
    server.setRequestHandler(CallToolRequestSchema, (request) => {
      calls.push(request.params)
      return result
    })
    const client = new Client({ name: 'test', version: '1' })
    const close = client.close.bind(client)
    client.close = async () => {
      await close()
      expect(client.transport).toBeUndefined()
      closed++
    }
    await server.connect(remote)
    await client.connect(local)
    return client
  }
  return { calls, connections, closed: () => closed }
}

test('T-17 one charged tool call expands eight values and prefers structured files over content', async () => {
  using project = game()
  await project.brief()
  await project.brief('normal')
  configure(project, { brush: mcp })
  const { adapter, host } = setup(project)
  const url = 'https://files.test/oak'
  const observed = serve(project, {
    structuredContent: {
      files: [
        { class: 'albedo', base64: 'YQ==' },
        { class: 'normal', url },
      ],
      provenance,
    },
    content: [resource, picture],
  })
  const brief = {
    ...readBrief(project.cwd, 'oak'),
    prompt: 'oak {seed}',
    request: { language: 'en', manner: 'calm', seconds: 2, longest: 512 },
    budget: { triangles: 160 },
  }
  const result = await adapter.generate(brief, { seed: 7, inputs: [] }, host)
  expect(project.charges).toEqual([0.25])
  expect(observed.connections).toEqual([
    { command: 'draw', args: ['--stdio'], cwd: project.path('intake/.acquire'), env: {} },
  ])
  expect(observed.calls).toEqual([
    {
      name: 'render',
      arguments: { text: 'oak {seed}', nested: [{ subject: 'dry oak' }, '7/512/en/calm/2/160', true, null, 3] },
    },
  ])
  expect(observed.closed()).toBe(1)
  expect(result.files.map((item) => item.bytes)).toEqual([Buffer.from('a'), Buffer.from(image)])
  expect(result.provenance).toEqual(provenance)
  expect(project.requests.map((request) => request.url)).toEqual([url])
})

test('T-17 resource blobs win over images and preserve supplied provenance', async () => {
  using project = game()
  await project.brief()
  const server = { url: 'https://tools.test/paint' }
  configure(project, { brush: { ...mcp, server } })
  const observed = serve(project, {
    content: [{ ...picture, data: 'YQ==' }, resource],
    structuredContent: { provenance },
  })
  const result = await project.run(...generate)
  expect(result.code, result.said).toBe(0)
  expect(observed.connections).toEqual([server])
  expect(observed.calls).toHaveLength(1)
  expect(observed.closed()).toBe(1)
  expect(readFileSync(project.path(raw))).toEqual(Buffer.from(image))
  expect(JSON.parse(project.read(state)).provenance).toEqual(provenance)
})

test('T-17 images and audio map in order with default provenance', async () => {
  using project = game()
  await project.brief()
  await project.brief('normal')
  configure(project, { brush: mcp })
  const observed = serve(project, { content: [picture, { type: 'audio', data: 'Yg==', mimeType: 'audio/wav' }] })
  const { adapter, host } = setup(project)
  const brief = readBrief(project.cwd, 'oak')
  const result = await adapter.generate(brief, { seed: 7, inputs: [] }, host)
  expect(result.files.map((item) => [item.class, item.bytes])).toEqual([
    ['albedo', Buffer.from(image)],
    ['normal', Buffer.from('b')],
  ])
  expect(result.provenance).toEqual({ ...provenance, prompt: brief.prompt })
  expect(observed.calls).toHaveLength(1)
  expect(observed.closed()).toBe(1)
})

test('T-17 a refused charge closes the connection before a tool call', async () => {
  using project = game()
  await project.brief()
  configure(project, { brush: mcp })
  const observed = serve(project, { content: [picture] })
  const { adapter, host } = setup(project)
  await expect(
    adapter.generate(readBrief(project.cwd, 'oak'), { seed: 7, inputs: [] }, { ...host, charge: meter(0).charge }),
  ).rejects.toThrow('Stopped before spending')
  expect(observed.calls).toHaveLength(0)
  expect(observed.closed()).toBe(1)
})

test('T-17 a tool error closes the client without trying another result or call', async () => {
  using project = game()
  await project.brief()
  configure(project, { brush: mcp })
  const observed = serve(project, { isError: true, content: [picture] })
  const result = await project.run(...generate)
  expect(result.code).toBe(1)
  expect(result.said).toContain('tool failed')
  expect(observed.calls).toHaveLength(1)
  expect(observed.closed()).toBe(1)
})
