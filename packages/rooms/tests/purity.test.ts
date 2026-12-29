import { expect, test } from 'bun:test'
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, resolve } from 'node:path'

const root = resolve(import.meta.dir, '../src')
function imports(path: string) {
  const source = readFileSync(path, 'utf8')
  const files = new Bun.Transpiler({ loader: 'ts' }).scan(source).imports.map((entry) => entry.path)
  // Include type-only imports which disappear during transpilation.
  for (const match of source.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)) if (match[1]) files.push(match[1])
  return new Set(files)
}

test('protocol uses only Zod and neither logic nor the demo can reach Node or Colyseus', () => {
  const protocol = resolve(root, 'transport/protocol.ts')
  expect([...imports(protocol)]).toEqual(['zod'])
  const seen = new Set<string>()
  function visit(path: string) {
    if (seen.has(path)) return
    seen.add(path)
    for (const name of imports(path)) {
      if (name.startsWith('.')) visit(resolve(dirname(path), name))
      else expect(name).toBe('zod')
    }
  }
  visit(resolve(root, 'logic.ts'))
  visit(resolve(root, 'same-browser.ts'))
  expect(seen.has(protocol)).toBe(true)
  visit(resolve(root, 'protocol.ts'))
})

test('only the sync entry can reach core', () => {
  for (const file of readdirSync(root, { recursive: true, encoding: 'utf8' })) {
    if (!file.endsWith('.ts')) continue
    for (const name of imports(resolve(root, file))) {
      if (file === 'sync.ts' && name.startsWith('./sync/')) continue
      if (/^sync[\\/]/.test(file) && name === '@automataframework/core') continue
      expect(name).not.toMatch(/^[.]+\/sync[./]/)
      expect(name).not.toMatch(/@automataframework\/core|\.\.\/core\//)
    }
  }
})
