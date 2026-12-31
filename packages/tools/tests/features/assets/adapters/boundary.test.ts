import { expect, test } from 'bun:test'
import { readFileSync, readdirSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { game, paid, state, raw } from '../../../lib/adapters.ts'
import { capabilityForClass } from '../../../../src/asset-adapters/contract/contract.ts'

const packages = join(import.meta.dirname, '../../../../..')
function scan(folder: string, forbidden: RegExp, exception?: string) {
  for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile() || entry.name === exception) continue
    const file = join(entry.parentPath, entry.name)
    expect(readFileSync(file, 'utf8'), file).not.toMatch(forbidden)
  }
}

test('T-14 only outside.ts may use the host network, processes, environment, clock or randomness', () => {
  const root = join(packages, 'tools/src/asset-adapters')
  const contract = readFileSync(join(root, 'contract/contract.ts'), 'utf8')
  const imports = Array.from(contract.matchAll(/(?:from\s+|import\s*\(?\s*)['"]([^'"]+)['"]/g), (match) => match[1])
  expect(imports.toSorted()).toEqual(['@automataframework/core', 'zod'])
  expect(capabilityForClass('figure')).toBe('model3D')
  expect(capabilityForClass('voice')).toBe('voice')
  expect(capabilityForClass('cubemap')).toBe('hdri')
  expect(capabilityForClass('unknown')).toBeUndefined()
  const forbidden =
    /fetch\s*\(|child_process|node:http|node:net|process\.env|Date\.now|new\s+Date\s*\(|Math\.random|Bun\.(?:env|spawn)/
  scan(root, forbidden, 'outside.ts')
  scan(root, /@automataframework\/(?:world-builder|characters|3d|2d|shell|extensions)/)
  const acquire = join(packages, 'tools/src/asset-acquire')
  scan(acquire, forbidden, 'outside.ts')
})

test('T-15 runtime packages stay independent of asset acquisition and adapter settings', () => {
  for (const name of ['core', '2d', '3d', 'extensions', 'shell'])
    scan(join(packages, name, 'src'), /asset-adapters|asset-acquire|adapters\.json/)
})

test('T-15 acquisition ignores provider filenames and keeps raw files and state out of public', async () => {
  using project = game()
  await project.brief()
  const tree = () => readdirSync(project.path('public'), { recursive: true })
  const before = tree()
  expect((await project.run(...paid)).code).toBe(0)
  expect(project.read(state)).toContain(raw)
  expect(tree()).toEqual(before)
})

test.each(['textures', '.acquire'])('T-15 refuse a link from intake/%s to public', async (folder) => {
  using project = game()
  await project.brief()
  symlinkSync(project.path('public'), project.path('intake/' + folder), 'junction')
  const before = readdirSync(project.path('public'))
  const result = await project.run(...paid)
  expect(result.code).toBe(1)
  expect(result.said).toContain('link')
  expect(readdirSync(project.path('public'))).toEqual(before)
})
