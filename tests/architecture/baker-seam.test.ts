import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { posix } from 'node:path'
import { references } from '../../scripts/module-paths.ts'

function importsBaker(file: string, text: string) {
  return references(file, text).some(({ value }) => {
    const target = posix.normalize(value.replace(/\?.*$/, ''))
    if (/(^|\/)rust-baker(\/|$)/.test(target)) return true
    if (/(^|\/)light-bake\/(?:seam|contract)([./]|$)/.test(target)) return true
    if (!/(^|\/)world-builder(?:\/(?:src|dist)\/index(?:\.[cm]?[jt]s)?)?$/.test(target)) return false
    return (
      file.includes('/src/') || /\b(?:keepBake|typescriptBaker|LightBaker|LightBakeJob|LightBakeReport)\b/.test(text)
    )
  })
}

test('runtime packages cannot import the light baker seam, including through types and re-exports', () => {
  const paths = new Bun.Glob('packages/{3d,core,worlds}/{src,tests,examples}/**/*.{ts,js,svelte}')
  const files = [...paths.scanSync('.')].map((path) => path.replaceAll('\\', '/'))
  for (const name of ['core', '3d', 'worlds'])
    expect(files.some((path) => path.startsWith('packages/' + name + '/src/'))).toBe(true)
  expect(files.filter((path) => importsBaker(path, readFileSync(path, 'utf8')))).toEqual([])
  for (const source of [
    "export * from '@automataframework/rust-baker'",
    "export type { LightBaker } from '../../world-builder/src/light-bake/contract.ts'",
    "void import('../../rust-baker/src/index.ts?raw')",
    "import type { LightBakeJob } from '@automataframework/world-builder'",
    "export * from '../../world-builder/src/light-bake/seam/baker.ts'",
    "type Job = import('@automataframework/world-builder').LightBakeJob",
    "void import('@automataframework/world-builder/light-bake/seam')",
    "void import('@automataframework/world-builder/light-bake/seam?raw')",
    "export * from '../../world-builder/dist/index.mjs?worker'",
    "import type { LightBakeReport } from '../../world-builder/src/index.cts'",
  ])
    expect(importsBaker('packages/core/src/index.ts', source)).toBe(true)
}, 30000)
