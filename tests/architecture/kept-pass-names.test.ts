import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { parseSync } from 'rolldown/utils'

test('reserve motionBlur for M4B.6c', () => {
  const kept = /\bmotionBlur\b/g
  const violations: string[] = []
  for (const file of new Bun.Glob('packages/*/src/**/*').scanSync({ onlyFiles: true, dot: true })) {
    const source = readFileSync(file, 'utf8')
    const matches = [...source.matchAll(kept)]
    if (!matches.length) continue
    // Identifiers and quoted keys are reserved.
    const comments = /\.[cm]?[jt]sx?$/.test(file) ? parseSync(file, source).comments : []
    for (const match of matches)
      if (!comments.some(({ start, end }) => start <= match.index && match.index < end))
        violations.push(file + ': ' + match[0])
  }
  expect(violations).toEqual([])
})
