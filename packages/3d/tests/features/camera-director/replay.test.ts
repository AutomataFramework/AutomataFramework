import { expect, test } from 'bun:test'
import {
  createContext,
  provide,
  release,
  recordPlay,
  replayPlay,
  serialize,
  restoreState,
  step,
  hashState,
  type PlayerInput,
} from '@automataframework/core'
import { loadPhysics3D } from '../../../../physics/src/index.ts'
import { cameraWalk } from '../../fixtures/three-cameras/game.ts'

test('CAM-122 replay and restore in the hall blend agree after the room cut', async () => {
  const game = cameraWalk(await loadPhysics3D())
  const own = createContext()
  try {
    provide(own, () => {
      const recording = recordPlay(game, { players: 1, seed: 17 })
      const inputs = Array.from({ length: 600 }, (_, tick): PlayerInput[] => [
        { down: [], sticks: { move: [tick < 280 ? 1 : 0, 0] } },
      ])
      let save = ''
      let active = ''
      const transitions: string[] = []
      let end = ''
      for (const frame of inputs) {
        const state = recording.push(frame)
        const camera = state.game.camera
        if (active !== camera.active) {
          active = camera.active
          transitions.push(active + ' ' + camera.blend)
        }
        if (camera.blend === 18) save = JSON.stringify(serialize(state))
        if (state.tick === 600) end = JSON.stringify(camera)
      }
      expect(transitions).toEqual(['yard 0', 'hall 1', 'room 0'])
      const play = recording.finish()
      expect(replayPlay(game, play).same).toBe(true)
      const loaded = restoreState<ReturnType<typeof game.init>>(JSON.parse(save))
      if (!loaded.ok) throw new Error(loaded.missing)
      let state = loaded.state
      for (const frame of inputs.slice(state.tick)) state = step(game, state, frame)
      expect(hashState(state)).toBe(play.end.hash)
      expect(JSON.stringify(state.game.camera)).toBe(end)
    })
  } finally {
    release(own)
  }
}, 30000)
