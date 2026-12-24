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
test('invalid numbers give a specific fix', () => {
  expect(() => effects3D({ ...header, particles: { sparks: { count: 400 } } })).toThrow(
    'sparks has a count of 400. A particle effect has 1 to 256 particles. Lower it, or split it into two effects.',
  )
  for (const life of [NaN, Infinity, -Infinity])
    expect(() => effects3D({ ...header, particles: { sparks: { life } } })).toThrow(
      'sparks "life" must be a finite number.',
    )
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
