import { expect, test } from 'bun:test'
import {
  createSimulationHost,
  setMotion,
  motionLevel,
  hashState,
  recordPlay,
  replayPlay,
  serialize,
  restoreState,
  step,
  type PlayerInput,
  type Serialized,
} from '@automataframework/core'
import { loadPhysics3D } from '../../../../physics/src/index.ts'
import { cameraYard } from '../../fixtures/camera-yard/game.ts'
import { shoulderShot3D } from '../../../src/scene.ts'

test('CAM-22 and CAM-24 yard replay, save, rollback and motion levels agree', async () => {
  const game = cameraYard(await loadPhysics3D())
  const inputs = Array.from({ length: 600 }, (_, index): PlayerInput[] => [
    {
      down: index === 240 || index === 590 ? ['recenter'] : [],
      sticks: {
        move: [0, index < 160 ? -1 : index >= 575 ? 1 : 0],
        look: [(index >= 160 && index < 200) || (index >= 580 && index < 590) ? 1 : 0, 0],
        'look-drag': [0, index === 215 ? 0.1 : 0],
        'look-mouse': [index === 220 ? -1 : 0, 0],
      },
    },
  ])
  function record(level: 0 | 2) {
    const own = createSimulationHost()
    try {
      setMotion(level, own)
      const recording = recordPlay(game, { players: 1, seed: 17 }, undefined, own)
      const saves: Serialized<ReturnType<typeof game.init>>[] = []
      const hashes = inputs.map((frame) => {
        const state = recording.push(frame)
        shoulderShot3D(state.game.camera, undefined, motionLevel(own))
        if (state.tick === 300 || state.tick === 584 || state.tick === 592)
          saves.push(structuredClone(serialize(state)))
        return hashState(state)
      })
      const play = recording.finish()
      expect(replayPlay(game, play, own).same).toBe(true)
      expect(saves).toHaveLength(3)
      expect(saves[1]!.game.camera.speed.x).toBeGreaterThan(0)
      expect(saves[2]!.game.camera.center).not.toBeNull()
      expect(saves[2]!.game.camera.leadZ.velocity).not.toBe(0)
      for (const saved of saves) {
        const loaded = restoreState<ReturnType<typeof game.init>>(JSON.parse(JSON.stringify(saved)), own)
        if (!loaded.ok) throw new Error(loaded.missing)
        let state = loaded.state
        for (const frame of inputs.slice(state.tick)) {
          state = step(game, state, frame)
          if (state.tick === saved.tick + 8) expect(hashState(state)).toBe(hashes[state.tick - 1]!)
        }
        expect(hashState(state)).toBe(play.end.hash)
      }
      return hashes
    } finally {
      own.destroy()
    }
  }
  expect(record(2)).toEqual(record(0))
}, 30000)
