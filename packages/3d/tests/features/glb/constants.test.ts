import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { parseSync, Visitor } from 'rolldown/utils'

test('only the glTF constants modules spell out wrap modes and component types', () => {
  const packages = resolve(import.meta.dirname, '../../../..')
  const definitions = new Set(['3d/src/glb/constants.ts', 'world-builder/src/codecs/gltf.ts'])
  const codes = new Set([33071, 10497, 33648, 5120, 5121, 5122, 5123, 5124, 5125, 5126])
  const violations: string[] = []
  const sources = new Bun.Glob('{3d,world-builder}/src/**/*.{ts,js,mts,mjs,tsx,jsx}')
  for (const path of sources.scanSync(packages)) {
    const file = path.replaceAll('\\', '/')
    if (definitions.delete(file)) continue
    const source = readFileSync(join(packages, file), 'utf8')
    const { program, errors } = parseSync(file, source)
    if (errors.length) throw Error(file + ': ' + errors[0]!.message)
    new Visitor({
      Literal({ value, start }) {
        if (typeof value === 'number' && codes.has(value))
          violations.push(file + ':' + source.slice(0, start).split('\n').length + ' uses ' + value)
      },
    }).visit(program)
  }
  expect(definitions.size).toBe(0)
  expect(violations).toEqual([])
})
