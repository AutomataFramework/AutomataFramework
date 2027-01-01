import { expect, test } from 'bun:test'
import { applyOp, invertOp, type AtomicOp, type ContentFiles } from '@automataframework/core'
import { sceneKind3D, scene3D, paintedLightStroke, lookPresets } from '../../../src/scene.ts'
import { passNotes3D } from '../../../src/look/notes.ts'

const stroke = paintedLightStroke.parse({
  id: 'sun',
  position3D: [0, 0, 1],
  colour: [1.25, 0.82, 0.4],
  radius: 2,
  strength: 1,
  mode: 'add',
})
const stage = { format: 2, kind: 'scene3D', id: 'yard', objects: [] } as const
const file = 'content/yard.json'

test('scene strokes reject bad bounds, unknown modes, duplicate ids and more than 4096 strokes', () => {
  const { schema } = sceneKind3D()
  for (const fields of [
    { radius: 0 },
    { radius: 65 },
    { strength: -1 },
    { strength: 1.1 },
    { colour: [1, -1, 1] },
    { mode: 'screen' },
    { sector: '' },
    { position3D: [0, 1] },
  ])
    expect(schema.safeParse({ ...stage, paintedLight: [{ ...stroke, ...fields }] }).success).toBe(false)
  expect(schema.safeParse({ ...stage, paintedLight: [stroke, stroke] }).success).toBe(false)
  const paintedLight = Array.from({ length: 4097 }, (_, index) => ({ ...stroke, id: 'sun-' + index }))
  expect(schema.safeParse({ ...stage, paintedLight }).success).toBe(false)
  expect(schema.safeParse({ ...stage, paintedLight: paintedLight.slice(1) }).success).toBe(true)
})

function apply(files: ContentFiles, op: AtomicOp) {
  const result = applyOp(files, op)
  if (!result.ok) throw Error(JSON.stringify(result.conflicts))
  return result.files
}

test('scene paint ops redo in order and undo all the way to an absent field', () => {
  const { ops } = sceneKind3D()
  const next = paintedLightStroke.parse({ ...stroke, id: 'crease', colour: [0.5, 0.5, 0.5], mode: 'multiply' })
  const start = new Map([[file, { ...stage, objects: [] }]])
  const changes = [
    ops.addPaintedLight(file, undefined, stroke),
    ops.addPaintedLight(file, [stroke], next),
    ops.removePaintedLight(file, [stroke, next], 'sun'),
  ]
  const end = changes.reduce<ContentFiles>(apply, start)
  expect<unknown>(end.get(file)).toEqual({ ...stage, paintedLight: [next] })
  const restored = apply(end, invertOp(changes[2]!))
  expect<unknown>(restored.get(file)).toEqual({ ...stage, paintedLight: [stroke, next] })
  expect(scene3D({ ...stage, objects: [], paintedLight: [stroke, next] }).paintedLight).toEqual([stroke, next])
  const undo = changes.toReversed().map(invertOp).reduce(apply, end)
  expect(undo).toEqual(start)
  expect(changes.reduce(apply, undo)).toEqual(end)
})

test('paint controls are opt-in and only affect retro and painted light', () => {
  for (const look of Object.values(lookPresets)) {
    expect(Object.hasOwn(look, 'vertexLight')).toBe(false)
    for (const passes of Object.values(look.passes)) {
      expect(passNotes3D(look, passes).unread).not.toContain('painted')
      for (const lighting of ['plain', 'retro', 'physical', 'painted']) {
        const notes = passNotes3D({ ...look, lighting, painted: { vertexLamps: true } }, passes)
        expect(notes.unread.includes('painted')).toBe(lighting === 'plain' || lighting === 'physical')
      }
    }
  }
})
