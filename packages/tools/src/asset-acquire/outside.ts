import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { StreamableHTTPClientTransport } from '@modelcontextprotocol/sdk/client/streamableHttp.js'
import { join, resolve as resolvePath } from 'node:path'
import { spawn } from 'node:child_process'
import { lstatSync, mkdtempDisposableSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { setTimeout } from 'node:timers/promises'
import { soundfont } from '../asset-adapters/audio/soundfont.ts'
import { acquireFolder, cliAdapter } from '../asset-adapters/bridges/cli.ts'
import { mcpAdapter } from '../asset-adapters/bridges/mcp.ts'
import type { AdapterContext, AssetAdapter, AssetCapability } from '../asset-adapters/contract/contract.ts'
import type { Outside } from '../asset-adapters/contract/outside.ts'
import { assetByteLimit, readAsset } from '../asset-adapters/contract/download.ts'
import type { loadAdapterSettings } from '../asset-adapters/settings.ts'
import type { Io } from '../lib/command-types.ts'
import type { Json } from '@automataframework/core'
import { extension, limit } from '../asset-adapters/contract/format.ts'
export { extension }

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

function localOutput(path: string, capability: 'model3D' | 'voice' | 'music') {
  const kind = capability === 'music' ? 'WAV' : 'output'
  const info = lstatSync(path, { throwIfNoEntry: false })
  if (!info?.isFile() || info.isSymbolicLink() || info.size > Math.min(assetByteLimit, limit))
    throw Error('Expected a regular ' + kind + ' file of at most 512 MB.')
  const bytes = readFileSync(path)
  if (extension(capability, bytes) !== (capability === 'model3D' ? 'glb' : 'wav')) {
    if (capability === 'music') throw Error('Expected WAV output from FluidSynth.')
    throw Error('Unexpected file format for ' + capability + '.')
  }
  return { code: 0, output: bytes.toString('base64') }
}

function localPath(folder: string, file: string | undefined) {
  if (!file || file === '.' || file.includes('..') || /[/\\:]/.test(file))
    throw Error('Use plain filenames for local assets.')
  return join(folder, file)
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
  const localHost =
    adapter.authMode === 'local' && typeof fields.baseUrl === 'string' ? new URL(fields.baseUrl).host : undefined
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
      const host = new URL(request.url).host
      if (host !== localHost && !adapter.hosts.includes(host)) throw Error(label + ' requested an undeclared host.')
      return send(new Request(request, { redirect: 'manual', signal }), request.redirect === 'manual')
    },
    async download(url) {
      const link = new URL(url)
      if (link.protocol !== 'https:' || link.username || link.password) throw Error('Use HTTPS without credentials.')
      const response = await send(new Request(link, { redirect: 'manual', credentials: 'omit', signal }))
      const bytes = await readAsset(response)
      extension(capability, bytes)
      return bytes
    },
    async run(command, input) {
      const cwd = acquireFolder(io.cwd)
      const secrets = Object.fromEntries((adapter.secrets ?? []).map((key) => [key, secret(key)]))
      const env = { PATH: io.env.PATH, HOME: io.env.HOME, ...secrets }
      if (name === 'blender') {
        using folder = mkdtempDisposableSync(join(cwd, 'blender-'))
        if (command[4] !== '--' || command.length !== 8) throw Error('Invalid Blender arguments.')
        const source = localPath(folder.path, command[5])
        const target = localPath(folder.path, command[6])
        writeFileSync(source, Buffer.from(input, 'base64'), { flag: 'wx' })
        const args = [...command.slice(0, 5), source, target, command[7]!]
        const result = await outside.start(args, '', { cwd: folder.path, env })
        return result.code ? result : localOutput(target, 'model3D')
      }
      if (name === 'local-speech') {
        using folder = mkdtempDisposableSync(join(cwd, 'local-speech-'))
        const args = command.map((arg) => arg.replaceAll('{outputFolder}', () => folder.path))
        const result = await outside.start(args, input, { cwd: folder.path, env })
        if (result.code) return result
        const entries = readdirSync(folder.path, { withFileTypes: true })
        if (entries.some((entry) => entry.isSymbolicLink())) throw Error('Speech output cannot contain links.')
        const [file] = entries
          .filter((entry) => entry.isFile() && /\.wav$/i.test(entry.name))
          .map((entry) => entry.name)
          .toSorted()
        if (!file) throw Error('Expected a WAV file from local speech.')
        return localOutput(join(folder.path, file), 'voice')
      }
      if (adapter !== soundfont) return outside.start(command, input, { cwd, env })
      // FluidSynth reads and writes binary files. Keep each render isolated behind the text-only run contract.
      const bankIndex = command.length - 2
      const bank = resolvePath(io.cwd, command[bankIndex]!)
      if (!lstatSync(bank, { throwIfNoEntry: false })?.isFile())
        throw Error('Set adapters.soundfont.soundFont to a regular SoundFont file.')
      using folder = mkdtempDisposableSync(join(cwd, 'soundfont-'))
      writeFileSync(join(folder.path, 'input.mid'), Buffer.from(input, 'base64'), { flag: 'wx' })
      const result = await outside.start(command.with(bankIndex, bank), '', { cwd: folder.path, env })
      return result.code ? result : localOutput(join(folder.path, 'render.wav'), 'music')
    },
  }
}
