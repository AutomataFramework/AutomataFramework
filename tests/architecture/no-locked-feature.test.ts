import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { traceTable } from '../../packages/3d/src/look/notes.ts'

test('only plain and engine select trace rules', () => {
  for (const key of ['staticSunShadow', 'softShadows', 'capsuleShadows'] as const)
    expect(traceTable[key], key).toEqual({ plain: 'unread', engine: 'read' })
  const locked = /(lighting|retro|physical|painted)/i
  for (const [key, row] of Object.entries(traceTable)) {
    expect(Object.keys(row).toSorted(), key).toEqual(['engine', 'plain'])
    expect(String(row.engine), key).not.toMatch(locked)
  }
  for (const file of ['rules.ts', 'notes.ts']) {
    const source = readFileSync('packages/3d/src/look/later/' + file, 'utf8')
    expect(file === 'notes.ts' ? source.replace(/^  painted:/m, '') : source, file).not.toMatch(locked)
  }
})
