import { expect, test } from 'bun:test'
import { newState, restoreState, serialize } from '@automataframework/core'
import { changeObject3D, sceneKind3D, resolveScene3D, writeScene3D } from '@automataframework/3d/scene'
import { physicsComponents3D } from '@automataframework/physics/kinds'
import { addSceneBodies3D, worldQuery3D, bodyPosition3D } from '@automataframework/physics'
import { inHarbour, built, start, quay, type HarbourState } from '../../fixtures/harbour/game.ts'

test('PHY-75 the saved quay moves pieces, bodies and regions together', () =>
  inHarbour((game, own) => {
    const file = sceneKind3D({ components: physicsComponents3D }).schema.parse(JSON.parse(writeScene3D(built.scene)))
    expect(resolveScene3D(file)).toEqual(resolveScene3D(built.scene))
    const state = newState(game, start, own)
    changeObject3D(state.game.scene, 'quay', { position3D: { x: 30, y: 0, z: 0 } })
    changeObject3D(state.game.scene, 'bench-north', { position3D: { x: 4, y: 0, z: -3 } })
    const loaded = restoreState<HarbourState>(JSON.parse(JSON.stringify(serialize(state))), own)
    if (!loaded.ok) throw new Error(loaded.missing)
    const moved = resolveScene3D(file, loaded.state.game.scene)
    addSceneBodies3D(own, moved)
    expect(moved.objects.find((item) => item.id === 'bench-north')!.world[12]).toBe(34)
    expect(bodyPosition3D(own, 'tree').x).toBe(33)
    const query = worldQuery3D(own)
    expect(query.ground({ x: 34, y: 1, z: -3 }, 2)?.body).toBe('bench-north')
    expect(query.ground({ x: 32, y: 1, z: -3 }, 2)?.body).toBe('quay-floor')
    expect(query.areasAt(quay)).toEqual([])
    expect(query.areasAt({ ...quay, x: 30 })).toEqual(['quay'])
  }))
