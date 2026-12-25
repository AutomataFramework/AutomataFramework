import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { get, type IncomingMessage } from 'node:http'
import { networkInterfaces } from 'node:os'
import { join } from 'node:path'
import { preview, projectVite } from '../../../src/dev/command.ts'

const cwd = mkdtempSync(join(import.meta.dirname, '../../../../shell/tests/preview-'))
const lines: string[] = []
const origin = 'https://sky-ship.trycloudflare.com'
const platform = {
  interfaces: networkInterfaces,
  terminal: process.stdin,
  vite: projectVite,
  find: () => 'cloudflared',
  tunnel: async () => ({ origin, stop() {} }),
}
const io = { cwd, env: {}, say: (line: string) => lines.push(line) }
writeFileSync(join(cwd, 'index.html'), '<html><head></head><body>game</body></html>')
writeFileSync(join(cwd, 'game.js'), 'export const lives=3')
writeFileSync(
  join(cwd, 'vite.config.mjs'),
  `
import {automata} from '../../dist/vite.js'
export default {logLevel:'silent',optimizeDeps:{noDiscovery:true},plugins:[
 automata().find(plugin=>plugin.name==='automata-live'),
 {name:'write-test',configureServer(server){
 server.middlewares.use('/write',(request,response)=>{
 response.writeHead(server.httpServer.automataPreview.guard(request,'write')?200:403).end()
 })
 }}]}`,
)
function socket(address: string, cookie: string, forwarded = false) {
  const settings = {
    protocols: ['vite-hmr'],
    headers: { cookie, ...(forwarded ? { 'x-forwarded-for': '10.0.0.1' } : {}) },
  }
  const peer = new WebSocket(address.replace('http:', 'ws:'), settings as unknown as string[])
  const connected = Promise.withResolvers<boolean>()
  const reload = Promise.withResolvers<void>()
  const restart = Promise.withResolvers<string>()
  peer.addEventListener('error', () => connected.resolve(false))
  peer.addEventListener('message', (event) => {
    const message = JSON.parse(String(event.data))
    if (message.type === 'connected') connected.resolve(true)
    if (message.type === 'full-reload') reload.resolve()
    if (message.event === 'automata:restart') restart.resolve(message.data)
  })
  peer.addEventListener('close', () => restart.resolve(''))
  return { peer, connected: connected.promise, reload: reload.promise, restart: restart.promise }
}

function proxy(address: string, cookie = '') {
  return new Promise<IncomingMessage>((resolve, reject) => {
    get(
      address,
      { headers: { host: new URL(origin).host, 'x-forwarded-proto': 'https', 'x-forwarded-for': '192.0.2.1', cookie } },
      (response) => {
        response.resume()
        resolve(response)
      },
    ).on('error', reject)
  })
}

async function exercise() {
  const running = await preview({ lan: true, host: '192.168.1.5', tunnel: true, qr: false }, io, platform)
  try {
    const address = lines[0]!
    const base = new URL(address).origin
    const token = new URL(address).searchParams.get('automata')!
    await Promise.all(
      ['/', '/game.js', '/__automata/locate', '/write'].map(async (path) => {
        const denied = await fetch(base + path)
        assert.equal(denied.status, 403)
        assert(!(await denied.text()).includes(token))
      }),
    )
    assert.equal(await socket(base, '').connected, false)
    const exchange = await fetch(address, { redirect: 'manual' })
    assert.equal(exchange.status, 303)
    assert.equal(exchange.headers.get('location'), '/')
    const plain = exchange.headers.get('set-cookie')!
    assert.match(plain, /HttpOnly; SameSite=Strict/)
    assert(!plain.includes('Secure'))
    assert(!plain.includes(token))
    assert.equal((await proxy(base)).statusCode, 403)
    const https = await proxy(address)
    const secure = https.headers['set-cookie']![0]!
    assert.match(secure, /; Secure/)
    assert.equal((await proxy(base, secure.split(';')[0])).statusCode, 200)
    const cookie = plain.split(';')[0]!
    const headers = { cookie }
    assert.equal((await fetch(base, { headers: { cookie, origin: 'https://unrelated.example' } })).status, 403)
    assert.equal((await fetch(base, { headers: { cookie, 'x-forwarded-proto': 'https' } })).status, 403)
    assert.equal((await fetch(base + '/write', { headers })).status, 403)
    assert.equal((await fetch(base + '/__automata/locate', { headers })).status, 200)
    const page = await (await fetch(base, { headers })).text()
    assert(page.includes('automata-dev') && !page.includes(token))
    // A second origin on the wildcard listener exercises LAN behavior without an external network.
    const second = address.replace('127.0.0.1', 'localhost')
    const opened = await fetch(second, { redirect: 'manual' })
    const lan = socket(new URL(second).origin, opened.headers.get('set-cookie')!.split(';')[0]!)
    assert(await lan.connected)
    const local = socket(base, cookie)
    const forwarded = socket(base, cookie, true)
    assert(await local.connected)
    assert(await forwarded.connected)
    local.peer.send(
      JSON.stringify({ type: 'custom', event: 'automata:report', data: { label: 'phone', message: 'ready' } }),
    )
    writeFileSync(join(cwd, 'index.html'), '<html><body>changed</body></html>')
    await Promise.all([local.reload, lan.reload, forwarded.reload])
    assert(lines.includes('[phone] ready'))
    await running.key('t')
    assert.equal((await fetch(base + '/game.js')).status, 403)
    assert.equal(await socket(base, cookie).connected, false)
    const next = await local.restart
    assert(next.startsWith(base + '/?automata=') && next !== address)
    assert.equal(await forwarded.restart, '')
    assert.equal(await lan.restart, '')
    assert.equal((await fetch(address)).status, 403)
    assert.equal((await fetch(base, { headers })).status, 403)
    assert.equal((await fetch(next, { headers: { 'x-automata-reconnect': '1' } })).status, 204)
  } finally {
    await running.close()
  }
  await checkWrites(true)
  await checkWrites(false)
}
async function checkWrites(shared: boolean) {
  lines.length = 0
  const writable = await preview({ qr: false, tunnel: shared, allowWrites: shared }, io, platform)
  try {
    const address = lines[0]!
    const base = new URL(address).origin
    if (shared) {
      assert.equal((await fetch(base)).status, 403)
      assert.equal(await socket(base, '').connected, false)
    } else assert.equal((await fetch(base + '/write')).status, 200)
    const exchange = await fetch(address, { redirect: 'manual' })
    const cookie = exchange.headers.get('set-cookie')!.split(';')[0]!
    assert.equal((await fetch(new URL('/write', address), { headers: { cookie } })).status, 200)
  } finally {
    await writable.close()
  }
}
try {
  await exercise()
} finally {
  rmSync(cwd, { recursive: true, force: true, maxRetries: 3 })
}
