import { test, expect } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import {
  createContext,
  provide,
  release,
  loadGame,
  recordPlay,
  replayPlay,
  serialize,
  restoreState,
  hashState,
  step,
  type Inputs,
} from '@automataframework/core'
import { loadPhysics3D, bodyPosition3D } from '@automataframework/physics'
import { shellKinds } from '../../../../shell/src/kinds.ts'
import { extensions } from '../../../src/features/settings/settings.ts'
import { lanternYard } from '../../../src/game.ts'

test('G3D-7 a walk across the quay replays twice and resumes halfway', async () => {
  const own = createContext()
  try {
    const loaded = await loadGame((path) => readFile(join(import.meta.dirname, '../../../public', path), 'utf8'), own, {
      extensions,
      kinds: shellKinds,
    })
    if (!loaded.ok) throw new Error(JSON.stringify(loaded.problems))
    const game = lanternYard(await loadPhysics3D())
    provide(own, () => {
      const input: Inputs = [{ down: [], sticks: { move: [0, -1] } }]
      const recording = recordPlay(game, { players: 1, seed: 17 })
      expect(bodyPosition3D('keeper').z).toBe(3)
      for (let tick = 0; tick < 39; tick++) recording.push(input)
      const middle = serialize(recording.push(input))
      const saved = JSON.stringify(middle)
      for (let tick = 0; tick < 40; tick++) recording.push(input)
      const play = recording.finish()
      expect(bodyPosition3D('keeper').z).toBeLessThan(0)
      for (let run = 0; run < 2; run++)
        expect(replayPlay(game, play)).toMatchObject({ same: true, hash: play.end.hash })
      const restored = restoreState(JSON.parse(saved) as typeof middle)
      if (!restored.ok) throw new Error(restored.missing)
      let state = restored.state
      for (let tick = 0; tick < 40; tick++) state = step(game, state, input)
      expect(hashState(state)).toBe(play.end.hash)
    })
  } finally {
    release(own)
  }
})
