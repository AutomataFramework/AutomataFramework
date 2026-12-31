import { expect, test } from 'bun:test'
import { writeScene, sceneKind3D, resolveScene } from '@automataframework/3d/scene'
import { physicsComponents3D } from '@automataframework/physics/kinds'
import { contentValue } from '@automataframework/core'
import { mapKind } from '@automataframework/extensions/maps'
import { pathsKind } from '@automataframework/extensions/paths'
import { compileEnvironment, environmentSchema } from '../../../src/index.ts'
import { harbour } from '../../fixtures/harbour/harbour.ts'
import json from '../../fixtures/harbour/harbour.json' with { type: 'json' }
const built = compileEnvironment(harbour)
test('PHY-65 file and code agree', () => {
  const other = compileEnvironment(environmentSchema.parse(json))
  expect(writeScene(other.scene)).toBe(writeScene(built.scene))
  for (const key of ['paths', 'map', 'positions3D'] as const) expect(other[key]).toEqual(built[key])
  expect(contentValue(mapKind, other.map)).toMatchObject({
    format: 3,
    routes: built.paths.id,
    source: { type: 'paths', paths: built.paths.id },
    places: [{ id: 'quay', position2D: { x: 160, y: 160 } }],
  })
})
test('PHY-66 and PHY-69 the scene resolves with physics alone and preserves surface choices', () => {
  const scene = sceneKind3D({ components: physicsComponents3D }).schema.parse(built.scene)
  const { objects } = resolveScene(scene)
  expect(objects.find((item) => item.id === 'bench-north')).toMatchObject({
    parent: 'quay',
    model: 'harbour/bench',
    surface: 'mesh',
  })
  expect(objects.find((item) => item.id === 'tree')).toMatchObject({ parent: 'quay', surface: 'splat' })
  expect(objects.find((item) => item.id === 'quay-floor')).toMatchObject({
    components: { body3D: { type: 'static', shapes: [{ ground: 'stone' }] } },
  })
  expect(Object.keys(built.models)).toEqual(['harbour/bench'])
})
test('RST-29 an omitted piece surface compiles as mesh', () => {
  const plain = compileEnvironment({
    ...harbour,
    map: undefined,
    pieces: { ...harbour.pieces, oak: { model: 'tree-oak' } },
  })
  expect(plain.scene.objects.find((item) => item.id === 'tree')).toMatchObject({ surface: 'mesh' })
  expect(plain.map).toBeNull()
})
test('PHY-67 a door blocks both edges in graph order', () => {
  const { graph, blockers } = contentValue(pathsKind, built.paths)
  expect(blockers).toEqual([{ id: 'gate', closed: true }])
  expect(graph!.edges).toEqual([
    { id: 'gate-in', from: 'quay', to: 'gate', cost: 70, blocker: 'gate' },
    { id: 'gate-out', from: 'gate', to: 'yard', cost: 70, blocker: 'gate' },
  ])
  expect(built.positions3D.map((point) => point.x)).toEqual([0, 14, 7])
  const sectors = Array.from({ length: 4095 }, (_, i) => ({ ...harbour.sectors[1]!, id: 's' + i }))
  expect(() => compileEnvironment({ ...harbour, sectors: [...harbour.sectors, ...sectors] })).toThrow(
    /4098[\s\S]*4096|4096[\s\S]*4098/,
  )
})
