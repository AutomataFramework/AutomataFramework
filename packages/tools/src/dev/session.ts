import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { connectGame, socketPort } from './socket.ts'
import { relay } from './relay.ts'
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, Server, ServerResponse } from 'node:http'
import type { Socket } from 'node:net'

type Peer = {
  send(text: string, done: (error?: Error) => void): void
  once(event: 'close', listener: () => void): void
}
type PreviewServer = {
  httpServer: Server
  ws: { on(event: 'connection', listener: (peer: Peer, request: IncomingMessage) => void): void }
}

export function localPage(request: IncomingMessage) {
  const address = request.socket.remoteAddress
  return (
    !!address &&
    /^(?:127\.|::ffff:127\.|::1$)/.test(address) &&
    /^127\.0\.0\.1(?::\d+)?$/.test(request.headers.host ?? '') &&
    request.headers['x-forwarded-for'] === undefined
  )
}

function secure(request: IncomingMessage) {
  return ('encrypted' in request.socket && request.socket.encrypted) || request.headers['x-forwarded-proto'] === 'https'
}

const originOf = (request: IncomingMessage) => `${secure(request) ? 'https' : 'http'}://${request.headers.host}`

const matches = (value: string | null, expected: string) => {
  if (!value) return false
  const bytes = Buffer.from(value)
  return bytes.length === expected.length && timingSafeEqual(bytes, Buffer.from(expected))
}

function allowedOrigin(request: IncomingMessage) {
  const origin = request.headers.origin
  return !origin || origin === originOf(request)
}

export function previewSession(port: number, shared: boolean, allowWrites: boolean, say: (line: string) => void) {
  const token = randomBytes(32).toString('base64url')
  const cookieName = `automata_${port}`
  const route = relay()
  let socketToken = ''
  let editors = ''
  let addEditors = ''
  const local = new Set<Peer>()
  const authenticated = new WeakSet<Peer>()
  const credential = (request: IncomingMessage) =>
    createHmac('sha256', token).update(originOf(request)).digest('base64url')
  function session(request: IncomingMessage) {
    return (
      request.headers.cookie?.split(';').some((part) => {
        const pair = part.trim()
        return pair.startsWith(cookieName + '=') && matches(pair.slice(cookieName.length + 1), credential(request))
      }) ?? false
    )
  }
  function guard(request: IncomingMessage, action: 'read' | 'write') {
    if (!allowedOrigin(request)) return false
    if (!shared)
      return (
        localPage(request) ||
        (/^localhost(?::\d+)?$/.test(request.headers.host ?? '') && request.headers['x-forwarded-for'] === undefined)
      )
    return session(request) && (action === 'read' || allowWrites)
  }
  function accept(request: IncomingMessage, response: ServerResponse) {
    if (!request.url?.startsWith('/')) {
      response.writeHead(400).end('Use a path on this server.')
      return false
    }
    const url = new URL('http://localhost' + request.url)
    const provided = url.searchParams.get('automata')
    const exchange = provided !== null && matches(provided, token) && allowedOrigin(request) && request.method === 'GET'
    if (provided !== null ? !exchange : !guard(request, 'read')) {
      response.writeHead(403).end('Open the current address from the terminal.')
      return false
    }
    if (exchange || (!shared && !session(request))) {
      response.setHeader(
        'Set-Cookie',
        `${cookieName}=${credential(request)}; Path=/; HttpOnly; SameSite=Strict${secure(request) ? '; Secure' : ''}`,
      )
    }
    if (!exchange) return true
    url.searchParams.delete('automata')
    response.setHeader('Cache-Control', 'no-store')
    response.setHeader('Referrer-Policy', 'no-referrer')
    if (request.headers['x-automata-reconnect'] === '1') response.writeHead(204).end()
    else response.writeHead(303, { Location: '/' + url.pathname.replace(/^\/+/, '') + url.search }).end()
    return false
  }
  return {
    address: (origin: string) => `${origin}/?automata=${token}`,
    async reconnect(address: string) {
      const message = JSON.stringify({ type: 'custom', event: 'automata:restart', data: address })
      await Promise.all([...local].map((peer) => new Promise<void>((resolve) => peer.send(message, () => resolve()))))
    },
    plugin: {
      name: 'automata-session',
      apply: 'serve',
      enforce: 'pre',
      configResolved(config: { webSocketToken: string; root: string }) {
        socketToken = config.webSocketToken
        const resolve = createRequire(join(config.root, 'package.json')).resolve
        for (const dimension of ['2d', '3d']) {
          const name = '@automataframework/' + dimension
          if (!resolve.paths(name)?.some((folder) => existsSync(join(folder, name, 'package.json')))) continue
          const factory = 'editorModule' + dimension.toUpperCase()
          editors += 'import { ' + factory + ' } from ' + JSON.stringify(name) + '\n'
          addEditors += `if(has('${dimension}')&&!has('editor${dimension.toUpperCase()}')) list.push(${factory}())\n`
        }
      },
      resolveId(id: string) {
        if (id === 'virtual:automata-socket') return '\0' + id
      },
      load(id: string) {
        if (id !== '\0virtual:automata-socket') return
        return `export const socketPort = ${socketPort}\nexport const connectGame = ${connectGame}`
      },
      transformIndexHtml: {
        order: 'pre',
        handler: () => [
          {
            tag: 'script',
            attrs: { type: 'module' },
            injectTo: 'head-prepend',
            children: `
          import {connectGame} from 'virtual:automata-socket'
          import {developModule,rendererShared,serveRemote} from '@automataframework/core'
          ${editors}
          window.__automataModules = modules => {
            const has = name => modules.some(item=>item.name===name)
            const list = has('develop') ? [] : [developModule()]
            ${addEditors}
            const connection = rendererShared('remoteSocket', {
              create: renderer => connectGame(address(), action => action === 'read' || ${!shared || allowWrites}, port => serveRemote(renderer, port)),
              stop: disconnect => disconnect()
            })
            list.push({name:'remote',build(engine){engine.shared(connection)},async openRenderer(renderer){renderer.shared(connection)}})
            return list
          }
          function address() {
            const url = new URL(import.meta.env.BASE_URL, location.origin)
            url.protocol = location.protocol === 'https:' ? 'wss:' : 'ws:'
            url.searchParams.set('token', ${JSON.stringify(socketToken)})
            url.searchParams.set('automataRemote','game')
            return url
          }`,
          },
        ],
      },
      configureServer(server: PreviewServer) {
        const http = server.httpServer
        Object.assign(http, { automataPreview: { guard, say, authorized: (peer: Peer) => authenticated.has(peer) } })
        // Intercept dispatch itself. Returning from an upgrade listener would still run Vite's listener.
        const emit = http.emit
        http.emit = function (event: string | symbol, ...args: unknown[]) {
          if (event === 'request' && !accept(args[0] as IncomingMessage, args[1] as ServerResponse)) return true
          if (event === 'upgrade' && !guard(args[0] as IncomingMessage, 'read')) {
            const socket = args[1] as Socket
            socket.end('HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\nOpen the current address from the terminal.')
            return true
          }
          return Reflect.apply(emit, http, [event, ...args])
        }
        server.ws.on('connection', (peer, request) => {
          route(peer as Parameters<typeof route>[0], request, (action) => session(request) && guard(request, action))
          if (!session(request) || !guard(request, 'read')) return
          authenticated.add(peer)
          if (!localPage(request)) return
          local.add(peer)
          peer.once('close', () => local.delete(peer))
        })
      },
    },
  }
}
