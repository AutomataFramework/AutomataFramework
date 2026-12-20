import { test, expect } from 'bun:test'
import type { LinkCheck, LoadedManifest } from '@automataframework/core'
import { effectCheck3D, effects3D } from '../../../src/scene.ts'
import { locateEffects3D } from '../../../src/features/effect-check/check.ts'
test('BFY-14 removing one located row removes only its problem', () => {
  const check: LinkCheck = effectCheck3D
  expect(check.kind).toBe('effects3D')
  expect(check.locate).toBe(locateEffects3D)
  const effects = effects3D({
    format: 1,
    id: 'effects',
    kind: 'effects3D',
    levels: { roof: { grade: 'missing', screen: 'crt' } },
  })
  const manifest: LoadedManifest = {
    format: 1,
    id: 'test',
    name: 'Test',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    assets: [],
    extensions: [],
    orientations: 'both',
    fullscreen: 'optional',
    content: [{ kind: effects.kind, id: effects.id, path: 'config/effects.json' }],
  }
  const input = { manifest, files: { effects } }
  const rows = locateEffects3D(effects, (field) => (field.at(-1) === 'grade' ? 7 : 8))
  expect(check.problems(input).map((problem) => problem.line)).toEqual([7, 8])
  rows.splice(
    rows.findIndex((row) => row.to === 'missing'),
    1,
  )
  expect(check.problems(input).map((problem) => problem.line)).toEqual([8])
})
