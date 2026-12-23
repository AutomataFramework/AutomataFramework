import { expect, test } from 'bun:test'
import { newState, serialize, recordPlay, replayPlay, type Play } from '@automataframework/core'
import type { SavedPhysics3D } from '@automataframework/physics'
import { environmentSchema3D } from '../../../src/index.ts'
import { inHarbour, start } from '../../fixtures/harbour/game.ts'
import json from '../../fixtures/harbour/harbour.json' with { type: 'json' }

test('PHY-76 harbour code and JSON share collider bytes and replay hash', async () => {
  let play: Play
  let snapshot: string
  await inHarbour((game, own) => {
    snapshot = (serialize(newState(game, start, own)).physics as SavedPhysics3D).snapshot
    const recording = recordPlay(game, start)
    for (let tick = 0; tick < 30; tick++) recording.push([{ down: tick === 2 ? ['open'] : [], sticks: {} }])
    play = recording.finish()
    expect(replayPlay(game, play).same).toBe(true)
  })
  await inHarbour((game, own) => {
    expect((serialize(newState(game, start, own)).physics as SavedPhysics3D).snapshot).toBe(snapshot)
    expect(replayPlay(game, play).same).toBe(true)
  }, environmentSchema3D.parse(json))
})
