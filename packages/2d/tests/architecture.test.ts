import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { moduleName, sourceLines } from '../../../scripts/check-line-budgets.ts'
import modules from '../modules.json' with { type: 'json' }

test('A26 keeps lighting code within its own budget and only TSL in the shader module', () => {
  const source = join(import.meta.dirname, '../src')
  const lighting = new Map<string, number>()
  let root = 0
  for (const entry of new Bun.Glob('**/*.ts').scanSync(source)) {
    const file = entry.replaceAll('\\', '/')
    const text = readFileSync(join(source, file), 'utf8')
    const name = moduleName(file, modules)
    if (name === 'light/shaders' || file === 'shaders.ts') {
      expect(text, file).toContain("from 'three/tsl'")
      continue
    }
    const lines = sourceLines(file, text)
    if (file.startsWith('light/')) lighting.set(name, (lighting.get(name) ?? 0) + lines)
    else root += lines
  }
  expect(root).toBeLessThanOrEqual(3500)
  expect(lighting.size).toBeLessThanOrEqual(4)
  for (const [name, lines] of lighting) expect(lines, name).toBeLessThanOrEqual(700)
  expect([...lighting.values()].reduce((sum, lines) => sum + lines, 0)).toBeLessThanOrEqual(2200)
})
