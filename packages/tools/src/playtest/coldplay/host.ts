import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { json } from 'node:stream/consumers'
import { chromium } from 'playwright-core'
import { openGame } from '../../game-browser/open.ts'
import { nodeFolder } from '../../lib/node-folder.ts'
import { type Action, sessionOf } from './session.ts'

export type Start = { session: string; folder: string; size: 'phone' | 'computer'; seed: number }

async function host({ session, folder, size, seed }: Start) {
  const executablePath = process.env['AUTOMATA_CHROMIUM']
  const browser = await chromium.launchServer({
    host: '127.0.0.1',
    args: ['--enable-unsafe-swiftshader'],
    ...(executablePath && { executablePath }),
  })
  const endpoint = browser.wsEndpoint()
  const files = nodeFolder(process.cwd())
  const control = createServer()
  try {
    const opened = await openGame(
      process.cwd(),
      process.env,
      () => {},
      { size, seed },
      () => chromium.connect(endpoint),
    )
    try {
      const game = await sessionOf(opened.page, files, folder, session, seed, size === 'phone')
      const { promise, resolve, reject } = Promise.withResolvers<void>()
      const timeout = () => setTimeout(() => game.finish().then(resolve, reject), 120_000).unref()
      let idle = timeout()
      let busy = false
      browser.once('close', resolve)
      control.on('request', async (request, response) => {
        if (busy || request.method !== 'POST' || request.url !== new URL(endpoint).pathname)
          return response.writeHead(409).end()
        busy = true
        clearTimeout(idle)
        try {
          const result = await game.step((await json(request)) as Action)
          response.end(JSON.stringify(result))
          if (typeof result !== 'string' && result.ended) {
            // Keep the browser connection alive until the caller has read its final frame.
            request.socket.once('close', resolve)
            setTimeout(resolve, 2000).unref()
            return
          }
          busy = false
          idle = timeout()
        } catch (error) {
          response.writeHead(400).end()
          reject(error)
        }
      })
      await new Promise<void>((ready) => control.listen(0, '127.0.0.1', ready))
      const port = (control.address() as AddressInfo).port
      await files.writeWhole(
        folder + '/session.json',
        Buffer.from(JSON.stringify({ endpoint, port, pid: process.pid })),
      )
      process.send!(game.first)
      process.disconnect()
      await promise.finally(() => clearTimeout(idle))
    } finally {
      await opened.close()
    }
  } finally {
    control.close()
    await browser.close()
  }
}

if (import.meta.main) await host(JSON.parse(process.argv[2]!))
