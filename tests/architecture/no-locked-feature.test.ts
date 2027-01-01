import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { traceTable } from '../../packages/3d/src/look/notes.ts'

test('only plain and engine select trace rules', () => {
  const locked = /\b(lighting|retro|physical|painted)\b/
  for (const [key, row] of Object.entries(traceTable)) {
    expect(Object.keys(row).toSorted(), key).toEqual(['engine', 'plain'])
    expect(String(row.engine), key).not.toMatch(locked)
  }
  for (const file of ['rules.ts', 'notes.ts']) {
    const source = readFileSync('packages/3d/src/look/later/' + file, 'utf8')
    expect(source.replace(/^  painted:/m, ''), file).not.toMatch(locked)
  }
})
