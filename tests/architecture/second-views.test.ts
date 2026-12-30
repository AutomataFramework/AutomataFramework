import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'

test('only the editor overlay can draw panes outside the game view budget', () => {
  const callers = []
  const root = 'packages/3d/src'
  for (const path of new Bun.Glob('**/*.ts').scanSync(root)) {
    const file = path.replaceAll('\\', '/')
    if (file === 'views/pane.ts') continue
    if (/\brenderPane3D\b/.test(readFileSync(root + '/' + file, 'utf8'))) callers.push(file)
  }
  expect(callers).toEqual(['module/overlay.ts'])
})
