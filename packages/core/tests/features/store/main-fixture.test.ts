// C1: a game made the old way (no entities, a plain object from `init`, written in place) still plays, saves and hashes
// exactly as on `main` before the store existed.
import { expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { createSaves, hashState, recordPlay, replayPlay } from '../../../src/index.ts'
import { inputAt, plainGame } from './plain-game.ts'

const memory = () => {
  const data = new Map<string, string>()
  return {
    data,
    get: (key: string) => data.get(key) ?? null,
    set: (key: string, value: string) => void data.set(key, value),
    remove: (key: string) => void data.delete(key),
  }
}

const fixture = JSON.parse(readFileSync(`${import.meta.dir}/fixtures/main-3bf60a4.json`, 'utf8')) as {
  play: Parameters<typeof replayPlay>[1]
  save: string
  saveHash: string
}

test('C1: a plain game with no entities plays to the replay hash and the save text recorded on main', () => {
  expect(replayPlay(plainGame, fixture.play).same).toBe(true)
  const rec = recordPlay(plainGame, { players: 1, seed: 12345 }, { game: 'plain', build: 'main' })
  let state = rec.push(inputAt(0))
  for (let tick = 1; tick < 60; tick += 1) state = rec.push(inputAt(tick))
  expect(rec.finish()).toEqual(fixture.play)
  const kept = memory()
  createSaves(kept, 'plain', () => 1700000000000).write('1', state)
  expect(kept.data.get('automata:plain:save:1')).toBe(fixture.save)
  expect(hashState(state)).toBe(fixture.saveHash)
})

test('C1: the save recorded on main loads back to the same hash', () => {
  const saves = createSaves(memory(), 'plain', () => 1)
  expect(saves.importInto('1', fixture.save).ok).toBe(true)
  const back = saves.read('1')
  if (!back.ok) throw new Error('the old save did not read')
  expect(hashState(back.value)).toBe(fixture.saveHash)
})
