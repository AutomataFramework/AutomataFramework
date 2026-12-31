import { afterAll, beforeAll } from 'bun:test'
import { mkdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { writePng } from '../../../world-builder/src/index.ts'
import { main } from '../../src/commands/registry.ts'
import type { Outside } from '../../src/asset-adapters/contract/outside.ts'
import type { AdapterContext, AssetAdapter, AssetCandidate, AssetResult, AssetBrief } from '../../src/index.ts'
import { templateGame } from './tools.ts'

const original = globalThis.fetch
beforeAll(() => {
  globalThis.fetch = Object.assign(async () => {
    throw Error('Unexpected live request')
  }, original)
})
afterAll(() => {
  globalThis.fetch = original
})

type Routes = Record<string, (request: Request) => Response>
export function fakeOutside(handlers: Routes) {
  const requests: Request[] = [],
    charges: number[] = [],
    waits: number[] = [],
    commands: Parameters<Outside['start']>[] = []
  const outside: Outside = {
    async send(request) {
      requests.push(request)
      const { host, pathname } = new URL(request.url)
      const route = handlers[host + pathname]
      if (!route) throw Error('Unexpected request to ' + host)
      return route(request)
    },
    async start(...args) {
      commands.push(args)
      return { code: 0, output: 'done' }
    },
    async connect() {
      throw Error('Unexpected server')
    },
    async wait(milliseconds) {
      waits.push(milliseconds)
    },
    now: () => new Date('2026-05-06T00:00:00Z'),
  }
  function observe(adapter: AssetAdapter): AssetAdapter {
    return {
      ...adapter,
      generate(brief, options, host) {
        return adapter.generate(brief, options, {
          ...host,
          charge(usd) {
            charges.push(usd)
            host.charge(usd)
          },
        })
      },
    }
  }
  return { outside, requests, charges, waits, commands, observe }
}
export const image = writePng({ width: 32, height: 32, pixels: new Uint8Array(32 * 32 * 4).fill(127) }, false)
export const token = 'fictional-access-token'
const stockUrl = 'https://library.test/oak'
const candidate = { id: 'oak', title: 'Dry oak', sourceUrl: stockUrl, license: 'CC0-1.0' }
export function routes(): Routes {
  return {
    'ambientcg.com/api/v2/full_json': () => Response.json({ foundAssets: [] }),
    'api.polyhaven.com/search': () => Response.json([]),
    'library.test/search': () => Response.json([candidate, { ...candidate, id: 'other', license: 'CC-BY-4.0' }]),
    'files.test/oak': () => new Response(Buffer.from(image)),
    'studio.test/create': () => new Response('task-4'),
    'studio.test/task-4': () => new Response('https://files.test/oak'),
  }
}

function files(brief: AssetBrief, bytes: Uint8Array) {
  return brief.outputs.map((output) => ({ class: output.class, bytes, name: '../../public/ignored.png' }))
}

async function retryRead<Value>(host: AdapterContext, read: () => Promise<Value>, attempt = 1): Promise<Value> {
  host.signal.throwIfAborted()
  try {
    return await read()
  } catch (error) {
    if (attempt >= 3 || !(error instanceof Error) || !/ answered (429|500)\./.test(error.message)) throw error
    await host.wait(500)
    return retryRead(host, read, attempt + 1)
  }
}

export const library: AssetAdapter = {
  name: 'library',
  label: 'Library',
  authMode: 'none',
  source: 'stock',
  capabilities: ['pbr'],
  hosts: ['library.test', 'files.test'],
  async search(_, query, host) {
    const response = await host.http(
      new Request('https://library.test/search?words=' + encodeURIComponent(query.words) + '&limit=' + query.limit),
    )
    return (await response.json()) as AssetCandidate[]
  },
  async generate(brief, options, host): Promise<AssetResult> {
    if (options.pick !== 'library:oak') throw Error('Choose library:oak.')
    return {
      files: files(brief, await retryRead(host, () => host.download('https://files.test/oak'))),
      provenance: {
        provider: 'Library',
        sourceUrl: stockUrl,
        model: null,
        license: 'CC0-1.0',
        prompt: null,
        seed: null,
        costUsd: 0,
      },
    }
  },
}
export const studio: AssetAdapter = {
  name: 'studio',
  label: 'Studio',
  authMode: 'api-key',
  source: 'generated',
  capabilities: ['pbr'],
  hosts: ['studio.test', 'files.test'],
  secrets: ['STUDIO_KEY'],
  estimateCost: () => 0.25,
  async generate(brief, options, host) {
    const headers = { authorization: host.secret('STUDIO_KEY') }
    let task = options.resume
    if (!task) {
      host.charge(0.25)
      task = await (
        await host.http(
          new Request('https://studio.test/create', { method: 'POST', headers, body: JSON.stringify(options) }),
        )
      ).text()
      host.checkpoint(task)
    }
    await host.wait(500)
    const response = await retryRead(host, () => host.http(new Request('https://studio.test/' + task, { headers })))
    const link = await response.text()
    return {
      files: files(brief, await host.download(link)),
      provenance: {
        provider: 'Studio',
        sourceUrl: null,
        model: options.model ?? null,
        license: 'proprietary',
        prompt: brief.prompt,
        seed: options.seed,
        costUsd: 0.25,
      },
    }
  },
}
export const state = 'intake/.acquire/oak.albedo.json'
export const raw = 'intake/textures/oak.albedo.png'
export const paid = ['generate', 'oak', '--confirm', '0.25', '--skip-stock']
export const pick = ['fetch', 'oak', '--pick', 'library:oak']
export function game({ pack = true } = {}) {
  const cwd = templateGame()
  const modules = join(cwd, 'node_modules/@automataframework')
  mkdirSync(modules, { recursive: true })
  if (pack) symlinkSync(join(import.meta.dirname, '../../../world-builder'), join(modules, 'world-builder'), 'junction')
  const path = (file: string) => join(cwd, file)
  const read = (file: string) => readFileSync(path(file), 'utf8')
  const settings = (values: object) =>
    writeFileSync(path('automata.adapters.json'), JSON.stringify({ format: 1, budgetUsd: 1, ...values }))
  settings({})
  const source = pathToFileURL(import.meta.filename).href
  function configure(items = 'library,studio') {
    writeFileSync(
      path('automata.config.ts'),
      "import {library,studio} from '" +
        source +
        "'\nexport default {modules:[" +
        (pack ? "{name:'@automataframework/world-builder'}," : '') +
        "{name:'test',adapters:[" +
        items +
        ']}]}\n',
    )
  }
  configure()
  const network = routes()
  const logs = fakeOutside(network)
  const env: Record<string, string> = { STUDIO_KEY: token }
  const io = { cwd, env, outside: logs.outside }
  async function run(...args: string[]) {
    const lines: string[] = []
    const code = await main(['asset', ...args], { ...io, say: (line) => lines.push(line) })
    return { code, said: lines.join('\n') }
  }
  async function brief(kind = 'albedo', subject = 'dry oak') {
    const result = await run('brief', kind, 'oak', '--subject', subject)
    if (result.code) throw Error(result.said)
  }
  return {
    cwd,
    path,
    read,
    run,
    brief,
    configure,
    network,
    settings,
    io,
    ...logs,
    [Symbol.dispose]() {
      rmSync(cwd, { recursive: true, force: true })
    },
  }
}
