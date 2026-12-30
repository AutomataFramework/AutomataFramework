import { afterEach, expect, test } from 'bun:test'
import { wholeTiles } from '../src/ice.ts'
import { penguins } from '../src/penguins.ts'
import { type Play, penguin, roundsToWin } from '../src/state.ts'
import { lateRoom, sitDown, still, wildInputs } from './play.ts'

const tables: { leave(): void }[] = []
afterEach(() => tables.splice(0).forEach((table) => table.leave()))
async function sit(players = 2, seed?: number) {
  const table = await sitDown(players, seed)
  tables.push(table)
  return table
}
const own = (simulation: Play, place: number) => penguins(simulation)[place]!.get(penguin)!
const slide = { down: ['slide'], sticks: { move: [1, 0] as [number, number] } }

test('a full slide throws the other penguin into the sea and takes the round', async () => {
  const table = await sit()
  table.run(95, [still, still])
  table.run(42, [slide, still])
  table.run(120, [still, still])
  expect(table.simulation.game.shoves).toBe(1)
  expect(own(table.simulation, 1).wetAt).toBeGreaterThan(0)
  expect(own(table.simulation, 0).wetAt).toBe(0)
  expect(table.simulation.game.scores).toEqual([1, 0])
})

test('the ice melts, so two penguins who stand still cannot draw a round out', async () => {
  const table = await sit()
  table.run(600, [still, still])
  expect(wholeTiles(table.simulation.game).length).toBeLessThan(50)
  table.run(1200, [still, still])
  expect(table.simulation.game.round).toBeGreaterThan(1)
})

test('three rounds win a match and the next match starts from nothing', async () => {
  const table = await sit()
  let crowned = false
  for (let tick = 0; tick < 6000 && !crowned; tick += 1) {
    const { phase, shoves, round } = table.simulation.game
    const aims = phase === 'fight' && shoves < round && own(table.simulation, 0).charge < 39
    table.run(1, [aims ? slide : still, still])
    crowned = table.simulation.game.phase === 'crown'
  }
  expect(table.simulation.game.scores[0]).toBe(roundsToWin)
  table.run(270, [still, still])
  expect(table.simulation.game).toMatchObject({ phase: 'ready', scores: [0, 0] })
})

test('alone, the second penguin plays itself and can win a round', async () => {
  const table = await sit(1)
  table.run(1500, [still])
  expect(table.simulation.game.scores[1]).toBeGreaterThan(0)
})

test('when a player drops out the floe waits, then counts down again', async () => {
  const table = await sit()
  table.run(200, [still, still])
  const away = [still, { ...still, away: true as const }]
  table.run(2, away)
  const ice = [...table.simulation.game.tiles]
  table.run(400, away)
  expect(wholeTiles(table.simulation.game)).toHaveLength(ice.filter((due) => due === 0).length)
  expect(table.simulation.game.held).toBe(true)
  table.run(2, [still, still])
  expect(table.simulation.game).toMatchObject({ held: false, phase: 'ready' })
})

test('the same presses play the same match twice', async () => {
  const inputs = wildInputs(11, 3000)
  const [one, other] = [await sit(), await sit()]
  for (const table of [one, other]) table.run(3000, (tick) => inputs[tick]!)
  expect(one.hash).toBe(other.hash)
  expect(one.simulation.game.round).toBeGreaterThan(2)
})

for (const late of [0, 4, 11])
  test(`two players whose presses arrive up to ${late} ticks late stay in the same match`, async () => {
    const room = await lateRoom(late, 7)
    tables.push(room)
    for (const inputs of wildInputs(late + 1, 1800)) room.step(inputs)
    for (let tick = 0; tick < 60; tick += 1) room.step()
    const { one, other } = room
    expect(one.confirmed).toBeGreaterThan(1500)
    expect(one.play()).toEqual(other.play()!)
    if (late) expect(one.rollbacks).toBeGreaterThan(20)
    expect([one.status, one.dialog, one.splitTick]).toEqual([undefined, undefined, undefined])
  })
