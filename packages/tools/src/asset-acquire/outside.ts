import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { lstatSync, mkdtempDisposableSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve as resolvePath } from 'node:path'
import { spawn } from 'node:child_process'
import { setTimeout } from 'node:timers/promises'
import { soundfont } from '../asset-adapters/audio/soundfont.ts'
import { acquireFolder, cliAdapter } from '../asset-adapters/bridges/cli.ts'
import { mcpAdapter } from '../asset-adapters/bridges/mcp.ts'
import type { AdapterContext, AssetAdapter, AssetCapability } from '../asset-adapters/contract/contract.ts'
import type { Outside } from '../asset-adapters/contract/outside.ts'
import type { loadAdapterSettings } from '../asset-adapters/settings.ts'
import type { Io } from '../lib/command-types.ts'
import type { Json } from '@automataframework/core'

const real: Outside = {
  send: (request) => fetch(request),
  wait: (milliseconds) => setTimeout(milliseconds),
  now: () => new Date(),
  start: ([program, ...args], input, options) =>
    new Promise((resolve, reject) => {
      const child = spawn(program!, args, { ...options, shell: false, stdio: ['pipe', 'pipe', 'ignore'] })
      let output = ''
      child.stdout.setEncoding('utf8').on('data', (text) => {
        output += text
      })
      child.on('error', reject).on('close', (code) => resolve({ code: code ?? 1, output }))
      child.stdin.on('error', reject).end(input)
    }),
  async connect(server) {
    const client = new Client({ name: 'automata-tools', version: '1' })
    await client.connect(
      'url' in server ? new StreamableHTTPClientTransport(new URL(server.url)) : new StdioClientTransport(server),
    )
    return client
  },
}

const limit = 512 * 1024 * 1024
export function extension(capability: AssetCapability, bytes: Uint8Array) {
  if (!(bytes instanceof Uint8Array) || bytes.length > limit) throw Error('Expected at most 512 MB of asset data.')
  const head = Buffer.from(bytes.subarray(0, 12)).toString('latin1')
  if (capability === 'model3D') {
    if (head.startsWith('glTF')) return 'glb'
  } else if (['image', 'pbr', 'hdri'].includes(capability)) {
    if (head.startsWith('\x89PNG\r\n\x1a\n') || /^(\xff\xd8\xff|RIFF.{4}WEBP)/s.test(head)) return 'png'
  } else {
    if (head.length >= 12 && head.startsWith('RIFF') && head.slice(8, 12) === 'WAVE') return 'wav'
    if (head.startsWith('OggS')) return 'ogg'
    if (/^(ID3|\xff[\xe0-\xff])/.test(head)) return 'mp3'
  }
  throw Error('Unexpected file format for ' + capability + '.')
}

export type Settings = ReturnType<typeof loadAdapterSettings>
export function withBridges(io: Io, settings: Settings, registered: readonly AssetAdapter[]) {
  const { PATH, HOME } = io.env
  const env = { ...(PATH && { PATH }), ...(HOME && { HOME }) }
  const outside = io.outside ?? real
  const adapters = [...registered]
  for (const { name, config } of settings.bridges) {
    if (adapters.some((adapter) => adapter.name === name))
      throw Error('Asset adapter ' + name + ' is already registered. Rename the bridge in adapters.json.')
    adapters.push(
      config.kind === 'cli'
        ? cliAdapter(name, config, io.cwd)
        : mcpAdapter(name, config, (server) => outside.connect(server), io.cwd, env),
    )
  }
  return adapters
}
export function context(
  io: Io,
  settings: Settings,
  adapter: AssetAdapter,
  capability: AssetCapability,
  charge: AdapterContext['charge'],
  checkpoint: AdapterContext['checkpoint'],
  signal: AbortSignal = new AbortController().signal,
): AdapterContext {
  const outside = io.outside ?? real
  const { name, label } = adapter
  const fields: Record<string, Json | undefined> = settings.adapters[name] ?? {}
  async function send(request: Request, manualRedirect = false) {
    request.headers.set('User-Agent', 'automata-tools')
    const response = await outside.send(request)
    if (manualRedirect && [301, 302, 303, 307, 308].includes(response.status)) return response
    if (!response.ok) {
      const body = settings
        .redact(await response.text())
        .replace(/\?\S+/g, '')
        .slice(0, 200)
      throw Error(label + ' answered ' + response.status + '. ' + body)
    }
    return response
  }
  function secret(key: string) {
    const value = settings.secret(name, key)
    if (!value) throw Error(label + ' needs ' + key + '. Set it in .env.local or adapters.json.')
    return value
  }
  return {
    charge,
    checkpoint,
    signal,
    secret,
    say: (line) => io.say(settings.redact(line)),
    now: outside.now,
    wait: outside.wait,
    setting: (key) => (Object.hasOwn(fields, key) ? fields[key] : undefined),
    async http(request) {
      if (!adapter.hosts.includes(new URL(request.url).host)) throw Error(label + ' requested an undeclared host.')
      return send(new Request(request, { redirect: 'manual', signal }), request.redirect === 'manual')
    },
    async download(url) {
      const link = new URL(url)
      if (link.protocol !== 'https:' || link.username || link.password) throw Error('Use HTTPS without credentials.')
      const response = await send(new Request(link, { redirect: 'manual', credentials: 'omit', signal }))
      const chunks: Uint8Array[] = []
      let size = 0
      if (Number(response.headers.get('content-length')) > limit) throw Error('Download exceeds 512 MB.')
      if (response.body)
        for await (const chunk of response.body) {
          size += chunk.length
          if (size > limit) throw Error('Download exceeds 512 MB.')
          chunks.push(chunk)
        }
      const bytes = Buffer.concat(chunks)
      extension(capability, bytes)
      return bytes
    },
    async run(command, input) {
      const cwd = acquireFolder(io.cwd)
      const env = Object.fromEntries((adapter.secrets ?? []).map((key) => [key, secret(key)]))
      const environment = { PATH: io.env.PATH, HOME: io.env.HOME, ...env }
      if (adapter !== soundfont) return outside.start(command, input, { cwd, env: environment })
      // FluidSynth reads and writes binary files. Keep each render isolated behind the text-only run contract.
      const bankIndex = command.length - 2
      const bank = resolvePath(io.cwd, command[bankIndex]!)
      if (!lstatSync(bank, { throwIfNoEntry: false })?.isFile())
        throw Error('Set adapters.soundfont.soundFont to a regular SoundFont file.')
      using folder = mkdtempDisposableSync(join(cwd, 'soundfont-'))
      writeFileSync(join(folder.path, 'input.mid'), Buffer.from(input, 'base64'), { flag: 'wx' })
      const result = await outside.start(command.with(bankIndex, bank), '', { cwd: folder.path, env: environment })
      if (result.code) return result
      const file = join(folder.path, 'render.wav')
      const info = lstatSync(file, { throwIfNoEntry: false })
      if (!info?.isFile() || info.size > limit) throw Error('Expected a regular WAV file of at most 512 MB.')
      const bytes = readFileSync(file)
      if (extension('music', bytes) !== 'wav') throw Error('Expected WAV output from FluidSynth.')
      return { code: 0, output: bytes.toString('base64') }
    },
  }
}
