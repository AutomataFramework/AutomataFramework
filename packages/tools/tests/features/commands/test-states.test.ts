import { expect, test } from 'bun:test'
import { mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { asWritten, templateGame } from '../../lib/tools.ts'

function fixture() {
  const cwd = templateGame()
  mkdirSync(join(cwd, 'tests/states'), { recursive: true })
  mkdirSync(join(cwd, 'saves'))
  function write(path: string, value: unknown) {
    writeFileSync(join(cwd, path), JSON.stringify(value))
  }
  function state(id: string, from: object, expected?: object) {
    write('tests/states/' + id + '.json', { format: 1, kind: 'testState', id, label: id, from, expect: expected })
  }
  writeFileSync(
    join(cwd, 'src/game.ts'),
    `
    export const game = {
      version:2,
      versions:[{part:'game',from:1,step(old){
        if(!old.place)throw Error('The place is gone')
        return {phase:old.place,scene:'harbour'}
      }}],
      start:()=>({phase:'waiting',scene:'harbour'}),
      command(simulation,command){simulation.game.phase=command.name},
    }
  `,
  )
  function save(game: object) {
    write('saves/old.json', {
      format: 1,
      game: 'my-game',
      version: 1,
      id: 'old',
      savedAt: 0,
      tick: 9,
      state: { tick: 9, seed: 1, game, physics: null, players: [{ id: 0 }], outcome: null },
    })
  }
  return {
    state,
    save,
    run: (...args: string[]) => asWritten(cwd, args),
    [Symbol.dispose]() {
      rmSync(cwd, { recursive: true, force: true })
    },
  }
}
test('play --state opens a command or a play at a specific tick, then accepts more input', async () => {
  using game = fixture()
  game.state(
    'turn',
    { start: { players: 1, seed: 1 }, commands: [{ tick: 2, command: { name: 'ready' } }] },
    { phase: 'ready' },
  )
  const turn = await game.run('play', '--state', 'turn')
  expect(turn.said).toContain('tick 3.')
  expect(turn.said).toContain('"phase":"ready"')
  expect((await game.run('record', '--name', 'trip', '--inputs', '[[7,{}]]')).code).toBe(0)
  game.state('half', { play: 'trip', tick: 4 })
  expect((await game.run('play', '--state', 'half', '--ticks', '1')).said).toContain('tick 5.')
})
test('check migrates every old save and rejects damage, the wrong version and mismatched expectations', async () => {
  using game = fixture()
  const from = { save: 'saves/old.json', version: 1 }
  game.state('old', from, { phase: 'boarding', scene: 'harbour' })
  game.save({ place: 'boarding' })
  const checked = await game.run('check')
  expect(checked.code, checked.said).toBe(0)
  const played = await game.run('play', '--state', 'old')
  expect(played.said).toContain('tick 9.')
  expect(played.said).toContain('"phase":"boarding"')
  game.state('other', from, { hash: 'wrong' })
  const mismatch = await game.run('check')
  expect(mismatch.code).toBe(1)
  expect(mismatch.said).toContain('tests/states/other.json')
  expect(mismatch.said).toContain('Expected hash')
  game.state('other', { ...from, version: 2 })
  expect((await game.run('check')).said).toContain('version 2')
  game.save({})
  const broken = await game.run('check')
  expect(broken.code).toBe(1)
  expect(broken.said).toContain('tests/states/old.json')
  expect(broken.said).toContain('damaged')
})
