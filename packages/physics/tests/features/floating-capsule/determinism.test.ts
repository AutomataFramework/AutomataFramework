import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

test('PHY-28 simulation sources avoid engine-dependent maths', () => {
  const packages = resolve(import.meta.dirname, '../../../..')
  const sources = ['physics/src', 'worlds/src', '3d/src/geometry', '3d/src/pose'].flatMap((folder) =>
    Array.from(new Bun.Glob(folder + '/**/*.{ts,js,mjs}').scanSync({ cwd: packages }), (file) =>
      file.replaceAll('\\', '/'),
    ),
  )
  expect(sources).toContain('physics/src/index.ts')
  expect(sources).toContain('3d/src/geometry/two-bone.ts')
  expect(sources).toContain('3d/src/pose/solver.ts')
  const problems: string[] = []
  for (const file of sources) {
    const source = readFileSync(resolve(packages, file), 'utf8')
    for (const call of source.matchAll(/\bMath\s*\.\s*(sin|cos|tan|atan2|acos|exp|pow)\s*\(/g)) {
      problems.push(`${file}:${source.slice(0, call.index).split('\n').length} Math.${call[1]}`)
    }
  }
  expect(problems).toEqual([])
})

test('shared capsule policies use only replay-safe arithmetic and fixed steps', () => {
  const folder = resolve(import.meta.dirname, '../../../src/capsule')
  const files = Array.from(new Bun.Glob('**/*.ts').scanSync({ cwd: folder }))
  expect(files).toContain('hover.ts')
  const forbidden =
    /Math\s*\.\s*(?:sin|cos|tan|asin|acos|atan|atan2|pow|exp|log|hypot|random)\b|\*\*|\b(?:Date|performance|60)\b|Math\.(?:min|max)\([^)]*Math\.(?:min|max)\(/
  for (const file of files) {
    const code = readFileSync(resolve(folder, file), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
    expect(code, file).not.toMatch(forbidden)
  }
})
