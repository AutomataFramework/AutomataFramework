import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { get } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { serve as tools } from '../packages/tools/src/play-commands/open.ts'
import { serve as inspect } from '../packages/world-builder/src/inspection/serve.ts'

async function play(folder: string, visit: (origin: string) => Promise<void>) {
  const server = await tools(folder)
  try {
    const address = server.address()
    if (!address || typeof address === 'string') throw Error('Missing play server port')
    await visit('http://127.0.0.1:' + address.port)
  } finally {
    server.close()
    server.closeAllConnections()
  }
}

function request(origin: string, path: string, host = new URL(origin).host) {
  return new Promise((resolve, reject) => {
    get(origin + path, { headers: { host } }, (response) => {
      let body = ''
      response.setEncoding('utf8')
      response.on('data', (chunk) => (body += chunk))
      response.on('end', () => resolve([response.statusCode, body]))
      response.on('error', reject)
    }).on('error', reject)
  })
}

for (const serve of [inspect, play]) {
  test(serve.name + ' hides missing files, path escapes and requests for another host', async () => {
    const root = mkdtempSync(join(tmpdir(), 'game-server-'))
    const folder = join(root, 'game')
    try {
      mkdirSync(folder)
      writeFileSync(join(folder, 'index.html'), 'game')
      writeFileSync(join(root, 'outside.txt'), 'private')
      symlinkSync(join(root, 'outside.txt'), join(folder, 'link.txt'))
      mkdirSync(join(folder, 'nested'))
      symlinkSync(join(root, 'outside.txt'), join(folder, 'nested/index.html'))
      await serve(folder, async (origin) => {
        expect(await request(origin, '/')).toEqual([200, 'game'])
        const refused = [
          ['/missing.txt'],
          ['/..%2Foutside.txt'],
          ['/link.txt'],
          ['/nested/'],
          ['/', 'other.invalid'],
        ] as const
        await Promise.all(
          refused.map(async ([path, host]) => {
            expect(await request(origin, path, host), path).toEqual([404, ''])
          }),
        )
      })
    } finally {
      rmSync(root, { recursive: true, force: true })
    }
  })
}
