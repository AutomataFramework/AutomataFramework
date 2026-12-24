import { test, expect } from 'bun:test'
import { readFileSync } from 'node:fs'
import { hashState, newState, serialize, restoreState } from '@automataframework/core'
import {
  effectComponents3D,
  sceneKind3D,
  resolveScene3D,
  sceneLighting3D,
  readEffects3D,
  changeObject3D,
  openScene3D,
  type SceneState3D,
} from '../../../src/scene.ts'
import { litRooms } from '../../fixtures/lit-rooms/scene.ts'
import { effects } from '../../fixtures/effects/effects.ts'
const json = JSON.parse(readFileSync(new URL('../../fixtures/lit-rooms/scene.json', import.meta.url), 'utf8'))
const schema = sceneKind3D({ components: effectComponents3D }).schema
const settings = readEffects3D({ effects })
test('BFY-8 and BFY-9 lit rooms require the effect components and sort by world path', () => {
  expect(sceneKind3D().schema.safeParse(json).success).toBe(false)
  expect(schema.parse(json)).toEqual({ ...litRooms, uid: json.uid })
  const resolved = resolveScene3D(litRooms)
  const lighting = sceneLighting3D(resolved, settings)
  expect(sceneLighting3D(resolveScene3D(schema.parse(json)), settings)).toEqual(lighting)
  expect(sceneLighting3D(resolved, settings)).toEqual(lighting)
  expect(lighting.areas.map((area) => area.path)).toEqual(['arch', 'hall', 'quay'])
  expect(lighting.lamps.map((lamp) => lamp.path)).toEqual(['beam', 'lantern-1', 'lantern-2'])
  expect(lighting.lamps[0]).toMatchObject({ position3D: { x: 8, y: 1, z: 0 }, on: true })
  expect(lighting.lamps[1]!.on).toBe(false)
})
test('lamps point along local negative z and use positive zero on perpendicular axes', () => {
  const room = structuredClone(litRooms)
  room.objects.find((object) => object.id === 'beam')!.rotation3D = { x: 0, y: 1, z: 0, w: 0 }
  const { lamps } = sceneLighting3D(resolveScene3D(room), settings)
  expect(lamps[0]!.direction3D).toStrictEqual({ x: 0, y: 0, z: 1 })
  expect(lamps[1]!.direction3D).toStrictEqual({ x: 0, y: 0, z: -1 })
})
test('BFY-13 a switched lamp survives a save and hashes identically twice', () => {
  const hashes = [litRooms, schema.parse(json)].map((file) => {
    const state = newState<SceneState3D>(
      { init: () => openScene3D(file), update: (current) => current },
      { seed: 12, players: 1 },
    )
    changeObject3D(state.game, 'lantern-1', { components: { lamp3D: { lamp: 'lantern', on: true } } })
    const loaded = restoreState<SceneState3D>(JSON.parse(JSON.stringify(serialize(state))))
    if (!loaded.ok) throw new Error(loaded.missing)
    expect(sceneLighting3D(resolveScene3D(file, loaded.state.game), settings).lamps[1]!.on).toBe(true)
    expect(hashState(loaded.state)).toBe(hashState(state))
    return hashState(loaded.state)
  })
  expect(hashes[0]).toBe(hashes[1])
})
