import { once } from 'node:events'
import { readFileSync, realpathSync } from 'node:fs'
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http'
import type { AddressInfo } from 'node:net'
import { extname, join, sep } from 'node:path'

const types: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.mjs': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.glb': 'model/gltf-binary',
  '.woff2': 'font/woff2',
}

export async function serve(
  folder: string,
  visit: (origin: string) => Promise<void>,
  host = '127.0.0.1',
  intercept?: (request: IncomingMessage, response: ServerResponse) => boolean,
) {
  const root = realpathSync(folder) + sep
  const server = createServer((request, response) => {
    try {
      if (request.headers.host !== address) throw Error()
      if (intercept?.(request, response)) return
      const path = decodeURIComponent(new URL(request.url ?? '/', 'http://game').pathname)
      const file = realpathSync(join(root, path, path.endsWith('/') ? 'index.html' : ''))
      if (file.startsWith(root)) {
        const bytes = readFileSync(file)
        response.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }).end(bytes)
        return
      }
    } catch {
      // Keep missing files and paths outside the build indistinguishable.
    }
    response.writeHead(404).end()
  })
  server.listen(0, host)
  await once(server, 'listening')
  const address = host + ':' + (server.address() as AddressInfo).port
  try {
    await visit('http://' + address)
  } finally {
    server.close()
    server.closeAllConnections()
  }
}
