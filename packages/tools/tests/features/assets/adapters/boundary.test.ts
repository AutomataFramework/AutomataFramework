import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { capabilityForClass } from '../../../../src/index.ts'

const root = join(import.meta.dirname, '../../../../src/asset-adapters')
test('T-14 the contract stays independent of the host and asset preparation packages', () => {
  const contract = readFileSync(join(root, 'contract/contract.ts'), 'utf8')
  const imports = Array.from(contract.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g), (match) => match[1])
  expect(imports.toSorted()).toEqual(['@automataframework/core', 'zod'])
  expect(capabilityForClass('figure')).toBe('model3D')
  expect(capabilityForClass('voice')).toBe('voice')
  expect(capabilityForClass('unknown')).toBeUndefined()
})

test('T-15 adapter plumbing never reads ambient credentials or launches a command', () => {
  for (const file of new Bun.Glob('**/*.ts').scanSync(root)) {
    const source = readFileSync(join(root, file), 'utf8')
    expect(source).not.toMatch(/process\.env|child_process|Bun\.env|Bun\.spawn/)
    expect(source).not.toMatch(/@automataframework\/(?:world-builder|characters|3d|2d|shell|extensions)/)
  }
})
