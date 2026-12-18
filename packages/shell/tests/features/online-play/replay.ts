import { readFileSync } from 'node:fs'
import { strict as assert } from 'node:assert'
import { type Play, createContext, provide, release, replayPlay } from '../../../../core/src/index.ts'
import { game } from './game.ts'

const files: Play[] = JSON.parse(readFileSync(0, 'utf8'))
assert.equal(files.length, 2)
assert.deepEqual(files[0], files[1])
for (const play of files) {
  const own = createContext()
  try {
    const again = provide(own, () => replayPlay(game, play))
    assert.equal(again.state.tick, play.end.tick)
    assert.equal(again.hash, play.end.hash)
    assert.equal(again.same, true)
  } finally {
    release(own)
  }
}
