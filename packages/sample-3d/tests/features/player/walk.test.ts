import { bakeModel3D } from '@automataframework/3d/bake'
import { makeAssets } from '../../../make-assets.ts'
import { loadYard } from '../../fixtures/figure.ts'
import { test, expect } from 'bun:test'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { recordPlay, replayPlay, serialize, restoreState, hashState, step, type Inputs } from '@automataframework/core'
import { bodyPosition3D } from '@automataframework/physics'
test('G3D-7 a walk across the quay replays twice and resumes halfway', async () => {
  makeAssets(undefined, bakeModel3D)
  const { own, game } = await loadYard((path) => readFile(join(import.meta.dirname, '../../../public', path)))
  try {
    const input: Inputs = [{ down: [], sticks: { move: [0, -1] } }]
    const recording = recordPlay(game, { players: 1, seed: 17 }, undefined, own)
    expect(bodyPosition3D(own, 'keeper').z).toBe(3)
    for (let tick = 0; tick < 39; tick++) recording.push(input)
    const middle = serialize(recording.push(input))
    const saved = JSON.stringify(middle)
    for (let tick = 0; tick < 40; tick++) recording.push(input)
    const play = recording.finish()
    expect(bodyPosition3D(own, 'keeper').z).toBeLessThan(0)
    for (let run = 0; run < 2; run++)
      expect(replayPlay(game, play, own)).toMatchObject({ same: true, hash: play.end.hash })
    const restored = restoreState(JSON.parse(saved) as typeof middle, own)
    if (!restored.ok) throw new Error(restored.missing)
    let state = restored.state
    for (let tick = 0; tick < 40; tick++) state = step(game, state, input)
    expect(hashState(state)).toBe(play.end.hash)
  } finally {
    own.destroy()
  }
})
