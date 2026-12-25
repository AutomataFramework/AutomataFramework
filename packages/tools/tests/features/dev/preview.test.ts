import { expect, test } from 'bun:test'
import { execFileSync, spawn } from 'node:child_process'
import { tmpdir, networkInterfaces } from 'node:os'
import { fileURLToPath } from 'node:url'
import { encode } from 'uqr'
import { main, loadCommands } from '../../../src/commands/registry.ts'
import { cloudflared, lanAddress, openTunnel, tunnelAddress } from '../../../src/dev/network.ts'
import { preview, projectVite } from '../../../src/dev/command.ts'
import { localPage } from '../../../src/dev/session.ts'
import type { IncomingMessage } from 'node:http'

const adapter = (address: string) => [{ address, family: 'IPv4', internal: false }]

const local = (host: string, address: string, headers = {}) =>
  localPage({ headers: { host, ...headers }, socket: { remoteAddress: address } } as IncomingMessage)

test('LAN skips host-only and virtual networks and accepts an explicit address', () => {
  const interfaces = {
    lo: adapter('127.4.1.1'),
    link: adapter('169.254.2.2'),
    docker0: adapter('172.16.1.1'),
    'vEthernet (WSL)': adapter('172.20.4.4'),
    VirtualBox: adapter('192.168.12.2'),
    WiFi: adapter('192.168.2.4'),
  }
  expect(lanAddress(interfaces)).toBe('192.168.2.4')
  expect(lanAddress(interfaces, '10.0.0.1')).toBe('10.0.0.1')
  expect(() => lanAddress({}, '127.0.0.1')).toThrow('--host')
  expect(() => cloudflared('')).toThrow('Install cloudflared')
  expect(tunnelAddress('INF | https://sky-ship.trycloudflare.com  |')).toBe('https://sky-ship.trycloudflare.com')
  expect(tunnelAddress('https://sky.trycloudflare.com.example.org')).toBeUndefined()
})

test('dev is CLI only and gives the missing project dependency fix', async () => {
  const lines: string[] = []
  const io = { cwd: tmpdir(), env: {}, say: (line: string) => lines.push(line) }
  await main(['--help'], io)
  expect(lines.join(' ')).toContain('dev:')
  expect((await loadCommands(io.cwd)).some((command) => command.name === 'dev')).toBe(false)
  await expect(projectVite(io.cwd)).rejects.toThrow('npm install -D vite')
})

test('only direct loopback pages receive replacement links', () => {
  expect(local('127.0.0.1:5173', '127.0.0.1')).toBe(true)
  expect(local('example.trycloudflare.com', '127.0.0.1')).toBe(false)
  expect(local('127.0.0.1', '192.168.1.1')).toBe(false)
  expect(local('127.0.0.1', '127.0.0.1', { 'x-forwarded-for': '127.0.0.1' })).toBe(false)
})

test('stopping a tunnel immediately removes its process exit listener', async () => {
  const start = new Proxy(spawn, {
    apply: () =>
      spawn(process.execPath, ['-e', "console.log('https://sky.trycloudflare.com'); process.stdin.resume()"]),
  })
  const baseline = process.listenerCount('exit')
  const tunnel = await openTunnel('cloudflared', 5173, start)
  tunnel.stop()
  expect(process.listenerCount('exit')).toBe(baseline)
})

test('the tunnel host precedes Vite creation and the QR carries the new address', async () => {
  const lines: string[] = []
  const calls: string[] = []
  const origin = 'https://sky-ship.trycloudflare.com'
  const config = { server: { open: false as string | boolean } }
  const server = {
    config,
    async listen() {},
    async close() {
      calls.push('close')
    },
    openBrowser() {
      calls.push(String(config.server.open))
    },
    ws: {
      send() {
        calls.push('reload')
      },
    },
  }
  const running = await preview(
    { qr: true, tunnel: true },
    { cwd: tmpdir(), env: {}, say: (line) => lines.push(line) },
    {
      interfaces: networkInterfaces,
      terminal: process.stdin,
      find: () => 'cloudflared',
      tunnel: async () => {
        calls.push('tunnel')
        return { origin, stop: () => calls.push('stop') }
      },
      vite: async () => ({
        loadConfigFromFile: async () => null,
        async createServer(options) {
          const settings = (options as { server: { allowedHosts: string[] } }).server
          expect(settings).not.toHaveProperty('hmr')
          calls.push(settings.allowedHosts[0] ?? 'local')
          return server
        },
      }),
    },
  )
  try {
    expect(calls).toEqual(['tunnel', 'sky-ship.trycloudflare.com'])
    expect(lines[1]).toStartWith(origin + '/?automata=')
    const matrix = encode(lines[1]!)
    const rows = lines[2]!
      .split('\n')
      .flatMap((line) => [
        Array.from(line, (block) => block === ' ' || block === '\u2584'),
        Array.from(line, (block) => block === ' ' || block === '\u2580'),
      ])
    expect(rows.slice(0, matrix.size)).toEqual(matrix.data)
    await running.key('o')
    await running.key('r')
    await running.key('q')
    expect(calls.slice(-2)).toEqual([lines[0]!, 'reload'])
    expect(lines.filter((line) => line === lines[2])).toHaveLength(2)
    await running.key('t')
    expect(calls.slice(-3)).toEqual(['stop', 'close', 'local'])
    expect(lines.at(-2)).not.toBe(lines[0])
  } finally {
    await running.close()
  }
})

test('a tunnel keeps local hot reload and rotating it ends remote access', () => {
  execFileSync('node', [fileURLToPath(import.meta.resolve('./vite-fixture.ts'))], { timeout: 40000, stdio: 'inherit' })
}, 45000)
