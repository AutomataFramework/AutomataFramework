import { expect, test } from 'bun:test'
import { globSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
function deploysRooms(text: string) {
  return /\bfly(?:ctl)?\s+(?:deploy|launch)\b|\bflydotio\/flyctl-actions\b|\bdeploy\b[^\n]*\brooms?\b|\brooms?\b[^\n]*\bdeploy\b/i.test(
    text.replace(/\\\r?\n/g, ' '),
  )
}
test('the guard catches room deploys and allows the separate preview worker', () => {
  for (const command of [
    'fly deploy',
    'flyctl deploy -c servers/rooms/fly.toml',
    'pnpm deploy:rooms',
    'cd packages/rooms && npm run deploy',
  ])
    expect(deploysRooms(command)).toBe(true)
  expect(deploysRooms('wrangler deploy --config preview/wrangler.jsonc')).toBe(false)
})
test('no workflow or package script deploys the room server', () => {
  const paths = globSync(['.github/workflows/*.{yml,yaml}', '**/package.json'], {
    cwd: root,
    exclude: ['**/dist/**', '**/node_modules/**', '.git/**'],
  }).map((path) => path.replaceAll('\\', '/'))
  expect(paths).toContain('packages/rooms/package.json')
  expect(paths).toContain('.github/workflows/preview.yml')
  const wrong = paths.filter((path) => {
    const text = readFileSync(resolve(root, path), 'utf8')
    if (!path.endsWith('.json')) return deploysRooms(text)
    const scripts: Record<string, string> = JSON.parse(text).scripts ?? {}
    return Object.entries(scripts).some(
      ([name, command]) =>
        deploysRooms(name + ' ' + command) ||
        (path === 'packages/rooms/package.json' && /\bdeploy\b/i.test(name + ' ' + command)),
    )
  })
  expect(wrong).toEqual([])
})
