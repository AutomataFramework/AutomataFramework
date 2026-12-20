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

test('BFY-22 effect and object links keep their own lines and fixes', () => {
  const rules = {
    kind: 'rules',
    id: 'lights',
    rules: [
      {
        id: 'light-lantern',
        // oxlint-disable-next-line no-thenable -- rule actions
        then: [{ type: 'custom', name: 'effect-3d', params: { effect: 'spark', at: 'post/lamp' } }],
      },
    ],
  }
  const file = 'content/lights.json'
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
    content: [{ kind: 'rules', id: 'lights', path: file }],
  }
  effectCheck3D.locate(rules, (path) => (path.at(-1) === 'effect' ? 11 : 12))
  expect(effectCheck3D.problems({ manifest, files: { lights: rules } })).toEqual([
    {
      file,
      line: 11,
      message: 'The rule "light-lantern" plays the effect "spark", but no effects file has it.',
      fix: 'Define "spark" under particles.',
    },
    {
      file,
      line: 12,
      message: 'The rule "light-lantern" names "post/lamp", but no scene has that object.',
      fix: 'Use a scene object path.',
    },
  ])
})
