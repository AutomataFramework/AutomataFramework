import { expect, test } from 'bun:test'
import { effects3D, effectKinds3D } from '../../../src/scene.ts'

const header = { format: 1, id: 'effects', kind: 'effects3D' } as const
test('format one only, strict fields and lowercase names', () => {
  for (const data of [
    { format: 2 },
    { unknown: true },
    { materials: { 'Bad name': {} } },
    { levels: { roof: { extra: true } } },
  ]) {
    expect(effectKinds3D.effects3D.schema.safeParse({ ...header, ...data }).success).toBe(false)
  }
})
test('particle blocks now belong in individual emitter files', () => {
  expect(effectKinds3D.effects3D.schema.safeParse({ ...header, particles: { sparks: {} } }).success).toBe(false)
})
test('lighting modes reject each other’s fields', () => {
  for (const entry of [
    { mode: 'retro', ambient: 1 },
    { mode: 'modern', level: 1 },
    { mode: 'modern', tint: '#ffffff' },
  ] as const) {
    expect(() => effects3D({ ...header, lightings: { hall: entry } })).toThrow(
      'hall "' + Object.keys(entry)[1] + '" is unknown and should be removed.',
    )
  }
})
