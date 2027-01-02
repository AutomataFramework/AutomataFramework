import { afterEach, describe, expect, test } from 'bun:test'
import { clearShare, blocksOf, groundAt, pushOut } from '../src/ground.ts'
import { carOf, personOf } from '../src/things.ts'
import { makeBot, type Hands } from './bot.ts'
import { enter, goHome } from './play.ts'

afterEach(goHome)
const idle = (): Hands => ({ stick: [0, 0], down: [] })

describe('the job', () => {
  test('is won by taking the coupe, losing the tail and parking', async () => {
    const table = await enter()
    table.play(60 * 100, makeBot({ wild: true }))
    expect(table.state.outcome).toBe('win')
    expect(table.game.stage).toBe('done')
    expect(table.game.pay).toBeGreaterThan(400)
  })
  test('goes the same way twice from the same seed', async () => {
    const [one, two] = [await enter(9), await enter(9)]
    one.play(900, makeBot({ wild: true }))
    two.play(900, makeBot({ wild: true }))
    expect(JSON.stringify(one.game)).toBe(JSON.stringify(two.game))
  })
  test('is lost when the player takes the coupe and just sits there', async () => {
    const table = await enter()
    const bot = makeBot()
    table.play(60 * 25, (game) => (game.hero.car ? idle() : bot(game)))
    expect(table.state.outcome).toBe('lose')
    expect(table.game.why).toBe('whyBoxed')
  })
  test('is lost when Brisk reaches the player on foot', async () => {
    const table = await enter()
    const bot = makeBot()
    let press = 0
    table.play(60 * 25, (game) =>
      game.stage === 'steal' ? bot(game) : { stick: [0, 0], down: game.hero.car && press++ % 2 ? ['use'] : [] },
    )
    expect(table.game.why).toBe('whyCaught')
  })
  test('is lost when the coupe is wrecked', async () => {
    const next = await enter()
    const again = makeBot()
    next.play(700, (game) => {
      if (game.stage !== 'steal') carOf(game, 'coupe').health = 0
      return again(game)
    })
    expect(next.game.why).toBe('whyWrecked')
  })
})

describe('the street', () => {
  test('people jump out of the way and get up again', async () => {
    const table = await enter()
    table.play(2, idle)
    const { game } = table
    const abel = personOf(game, 'abel')
    const car = carOf(game, 'parked')
    Object.assign(car, { x: abel.x - 9, z: abel.z, yaw: Math.PI / 2, vx: 13, vz: 0 })
    table.play(40, idle)
    expect(['leap', 'down', 'stand']).toContain(abel.mood)
    table.play(400, idle)
    expect(['stroll', 'stand']).toContain(abel.mood)
  })
  test('nobody walks through a wall and kerbs are a step up', () => {
    const wall = blocksOf([{ centre3D: { x: 0, y: 2, z: 0 }, size3D: { x: 4, y: 4, z: 2 }, layer: 'world' }])[0]!
    expect(pushOut(0, 1.2, 0.32, wall)?.depth).toBeCloseTo(0.12)
    expect(pushOut(0, 2, 0.32, wall)).toBeNull()
    expect(clearShare([wall], { x: 0, z: -5 }, { x: 0, z: 5 }, 0)).toBeCloseTo(0.4)
    expect(groundAt(0, 0)).toBe(0.15)
    expect(groundAt(0, 17)).toBe(0)
  })
})
