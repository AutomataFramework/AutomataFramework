import { describe, expect, test } from 'bun:test'
import { type Inputs, gameTick, hashState } from '@automataframework/core'
import { nodeAt, pathNamed, paths } from '../src/course.ts'
import { lamps } from '../src/things.ts'
import { pilot, press } from './pilot.ts'
import { type Run, setOff } from './play.ts'

const wholeRun = 60 * 100
const orchard = pathNamed('orchard')
async function playedBy(lamp = 0) {
  const run = await setOff(lamp)
  const steer = pilot()
  run.run(wholeRun, (play) => steer({ game: play.game, tick: gameTick(play) }))
  return run
}
/** Puts her on the first path with a speed, clear of everything that could touch her. */
function place(run: Run, x: number, speed: number) {
  const s = paths[orchard]!.nodes.find(({ at }) => at.x >= x)!.s
  const { at, way, up } = nodeAt(paths[orchard]!, s)
  Object.assign(run.game().hero, { path: orchard, s, speed, at, way, up })
  run.game().crocks = []
}

describe('a whole run', () => {
  test('a good runner lights the kiln, and the same inputs give the same run', async () => {
    const [first, second] = [await playedBy(), await playedBy()]
    expect({ outcome: first.state.outcome, embers: first.game().embers }).toEqual({ outcome: 'win', embers: 3 })
    expect(first.game().carried).toBeGreaterThan(80)
    expect(hashState(second.state)).toBe(hashState(first.state))
  })

  test('running without ever jumping puts the ember out', async () => {
    const run = await setOff()
    run.run(wholeRun, () => press(1))
    expect({ outcome: run.state.outcome, embers: run.game().embers }).toEqual({ outcome: 'lose', embers: 0 })
  })

  test.each(lamps.map((_, lamp) => lamp).slice(1))('lamp %i is a fair place to start again', async (lamp) => {
    expect((await playedBy(lamp)).state.outcome).toBe('win')
  })
})

describe('slopes', () => {
  test('a ball gains more speed down a hill than a runner does', async () => {
    const [ball, runner] = [await setOff(), await setOff()]
    for (const run of [ball, runner]) place(run, 28, 17)
    ball.run(90, () => press(1, ['roll']))
    runner.run(90, () => press(1))
    expect(ball.game().hero.speed).toBeGreaterThan(runner.game().hero.speed + 2)
  })

  test('holding Roll at a stand winds her up, and letting go shoots her off', async () => {
    const run = await setOff()
    run.run(60, () => press(0, ['roll']))
    expect(run.game().hero.speed).toBe(0)
    run.run(2, () => press(0))
    expect(run.game().hero.speed).toBeGreaterThan(24)
  })
})

describe('loops', () => {
  const loop = paths[orchard]!.loops[0]!
  const through = async (speed: number, steer: () => Inputs) => {
    const run = await setOff()
    place(run, loop.x - 9, speed)
    let high = -Infinity
    run.run(260, () => {
      const { hero } = run.game()
      if (hero.path === orchard) high = Math.max(high, hero.at.y)
      return steer()
    })
    return { high, hero: run.game().hero }
  }
  test('at a run she goes over the top and out on the far side', async () => {
    const { high, hero } = await through(17, () => press(1))
    expect(high).toBeGreaterThan(loop.y + loop.radius * 1.9)
    expect(hero.at.x).toBeGreaterThan(loop.x + loop.radius)
  })
  test('too slow, she drops off the wall and never reaches the top', async () => {
    const { high, hero } = await through(7, () => press(0))
    expect(high).toBeLessThan(loop.y + loop.radius)
    expect(hero.at.x).toBeLessThan(loop.x + loop.radius)
  })
})

test('a hit scatters the beads, and a hit without beads costs an ember', async () => {
  const run = await setOff()
  const { game } = run
  const meetCrock = () => {
    const [crock] = game().crocks
    place(run, 58, 10)
    game().crocks = [{ ...crock!, path: orchard, s: game().hero.s + 4, brokenAt: -1 }]
    game().beads = []
    run.run(60, () => press(1))
  }
  game().carried = 12
  meetCrock()
  expect({ carried: game().carried, embers: game().embers }).toEqual({ carried: 0, embers: 3 })
  run.run(150, () => press(0))
  meetCrock()
  expect(game().embers).toBe(2)
})
