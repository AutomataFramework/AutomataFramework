import { extensionPlugin } from '../extensions/plugin.ts'
import { indexSource } from '../extensions/index-source.ts'
import { configuration } from '../extensions/configuration.ts'
import { context } from '../lib/tool-module.ts'
import { runBuilds, watchBuilds, type BuildWatcher } from '../lib/builds.ts'
import { createRequire } from 'node:module'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { Command, CommanderError } from 'commander'
import { renderUnicodeCompact } from 'uqr'
import type { Io } from '../lib/command-types.ts'
import { previewSession } from './session.ts'
import { availablePort, cloudflared, lanAddress, maxTcpPort, openTunnel } from './network.ts'

type Server = {
  watcher?: BuildWatcher
  listen(): Promise<unknown>
  close(): Promise<void>
  config: { server: { open: string | boolean } }
  openBrowser(): void
  ws: { send(message: { type: 'full-reload' }): void }
}
type ProjectVite = {
  createServer(options: object): Promise<Server>
  loadConfigFromFile(
    environment: object,
    file: undefined,
    root: string,
  ): Promise<{ config: { server?: { port?: number } } } | null>
}
export async function projectVite(root: string): Promise<ProjectVite & { build(options: object): Promise<unknown> }> {
  const resolve = createRequire(join(root, 'package.json')).resolve
  let file: string
  try {
    file = resolve('vite')
  } catch {
    throw new Error('Install Vite in the game with npm install -D vite.')
  }
  return import(pathToFileURL(file).href)
}

type Flags = { lan?: boolean; tunnel?: boolean; host?: string; port?: string; allowWrites?: boolean; qr: boolean }
const system = {
  interfaces: networkInterfaces,
  find: cloudflared,
  tunnel: openTunnel,
  vite(root: string): Promise<ProjectVite> {
    return projectVite(root)
  },
  terminal: process.stdin,
}

export async function preview(flags: Flags, io: Io, platform = system) {
  const { say, cwd } = io
  const { builds, on } = await configuration(cwd)
  const index = indexSource(on, true)
  if (!index.ok) throw Error(index.problems[0]!.message)
  const plugins = on.size ? [extensionPlugin(cwd, index.value)] : []
  const tools = context(io)
  await runBuilds(builds, tools)
  const host = flags.lan ? '0.0.0.0' : '127.0.0.1'
  const lan = flags.lan ? lanAddress(platform.interfaces(), flags.host) : undefined
  const vite = await platform.vite(cwd)
  const configured = flags.port
    ? null
    : await vite.loadConfigFromFile({ command: 'serve', mode: 'development' }, undefined, cwd)
  const first = Number(flags.port ?? configured?.config.server?.port ?? 5173)
  if (!Number.isInteger(first) || first < 1 || first > maxTcpPort)
    throw new Error(`Give --port a number between 1 and ${maxTcpPort}.`)
  const port = await availablePort(first, host, !!flags.port)
  const local = `http://127.0.0.1:${port}`
  const connect = () => platform.tunnel(platform.find(io.env['PATH'] ?? io.env['Path'] ?? ''), port)
  type Tunnel = Awaited<ReturnType<typeof connect>>
  async function start(
    tunnel: Tunnel | undefined,
    previous?: { session: ReturnType<typeof previewSession>; close(): Promise<void> },
  ) {
    const shared = !!(lan || tunnel)
    const session = previewSession(port, shared, !!flags.allowWrites, say)
    const here = session.address(local)
    let server: Server | undefined
    try {
      if (previous) {
        await previous.session.reconnect(here)
        await previous.close()
      }
      server = await vite.createServer({
        root: cwd,
        plugins: [session.plugin, ...plugins],
        server: {
          host,
          port,
          strictPort: true,
          open: false,
          forwardConsole: false,
          allowedHosts: tunnel ? [new URL(tunnel.origin).hostname] : [],
        },
      })
      await server.listen()
    } catch (error) {
      tunnel?.stop()
      await server?.close()
      throw error
    }
    const running = server
    if (builds.length && running.watcher)
      watchBuilds(running.watcher, builds, tools, () => running.ws.send({ type: 'full-reload' }))
    function print() {
      say(here)
      const code = (address: string) => {
        if (flags.qr) say(renderUnicodeCompact(address))
      }
      if (!shared) code(here)
      for (const origin of [lan && `http://${lan}:${port}`, tunnel?.origin]) {
        if (!origin) continue
        const address = session.address(origin)
        say(address)
        code(address)
      }
      if (lan) say('Plain HTTP on mobile disables WebGPU and gamepads. The game uses WebGL2. Use --tunnel for HTTPS.')
      if (shared && !flags.allowWrites) say('Content writes are off. Use --allow-writes to enable them.')
    }
    print()
    return {
      session,
      tunnel,
      print,
      close: async () => {
        tunnel?.stop()
        await running.close()
      },
      reload: () => running.ws.send({ type: 'full-reload' }),
      open: () => {
        running.config.server.open = here
        running.openBrowser()
        running.config.server.open = false
      },
    }
  }
  let current = await start(flags.tunnel ? await connect() : undefined)
  async function key(value: string) {
    if (value === 't') current = await start(current.tunnel ? undefined : await connect(), current)
    if (value === 'q') current.print()
    if (value === 'r') current.reload()
    if (value === 'o') current.open()
  }
  return { key, close: () => current.close() }
}

export async function dev(args: string[], io: Io, platform = system) {
  const write = (line: string) => io.say(line.trimEnd())
  const program = new Command('automata dev')
    .exitOverride()
    .configureOutput({ writeOut: write, writeErr: write })
    .option('--lan', 'Serve on the local network')
    .option('--tunnel', 'Start a Cloudflare Quick Tunnel')
    .option('--port <number>', 'Listen on this port')
    .option('--host <ip>', 'Print this LAN address')
    .option('--allow-writes', 'Allow content writes on shared previews')
    .option('--no-qr', 'Print addresses only')
  try {
    program.parse(args, { from: 'user' })
    const running = await preview(program.opts<Flags>(), io, platform)
    const input = platform.terminal
    let pending = Promise.resolve()
    function read(chunk: Buffer) {
      const value = chunk.toString()
      if (value === '\u0003') return void stop()
      pending = pending.then(() => running.key(value)).catch((error) => io.say(String(error)))
    }
    async function stop() {
      process.off('SIGINT', stop)
      process.off('SIGTERM', stop)
      if (input.isTTY) {
        input.off('data', read)
        input.setRawMode(false)
        input.pause()
      }
      await pending
      await running.close()
    }
    process.once('SIGINT', stop)
    process.once('SIGTERM', stop)
    if (input.isTTY) {
      io.say('q QR code   t toggle tunnel   r reload   o open   Ctrl+C stop')
      input.setRawMode(true)
      input.on('data', read)
    }
    return 0
  } catch (error) {
    if (error instanceof CommanderError) return error.exitCode
    io.say(error instanceof Error ? error.message : String(error))
    return 1
  }
}
