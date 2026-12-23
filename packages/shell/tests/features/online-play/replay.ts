import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { type Play, createSimulationHost, replayPlay } from '../../../../core/src/index.ts'
import { game } from './game.ts'

const files: Play[] = JSON.parse(readFileSync(0, 'utf8'))
assert.equal(files.length, 2)
assert.deepEqual(files[0], files[1])
for (const play of files) {
  const own = createSimulationHost()
  try {
    const again = replayPlay(game, play, own)
    assert.equal(again.state.tick, play.end.tick)
    assert.equal(again.hash, play.end.hash)
    assert.equal(again.same, true)
  } finally {
    own.destroy()
  }
}
