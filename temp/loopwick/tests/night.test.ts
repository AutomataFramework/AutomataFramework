import { afterEach, describe, expect, test } from 'bun:test'
import {
  type Inputs,
  type Simulation,
  hashState,
  newState,
  position2D,
  simulationOf,
  step,
} from '@automataframework/core'
import { pointsFor } from '../src/loops.ts'
import { ember, fullLight, glade, shade } from '../src/things.ts'
import { careful, nightOf, openNight, steer } from './play.ts'

const open: { destroy(): void }[] = []
afterEach(() => {
  for (const host of open.splice(0)) host.destroy()
})

async function start(seed = 4) {
  const { game, host } = await openNight()
  open.push(host)
  let state = newState(game, { players: 1, seed }, host)
  const simulation = simulationOf(host) as Simulation
  return {
    simulation,
    state: () => state,
    run(ticks: number, inputs: (simulation: Simulation) => Inputs) {
      for (let tick = 0; tick < ticks && !state.outcome; tick += 1) state = step(game, state, inputs(simulation))
    },
  }
}

const still = () => steer(0, 0)
/** Steers in circles: 60 ticks of steady turning is about one loop. */
const circling = (simulation: Simulation) => {
  const { heading } = [...simulation.query(ember)][0]!.get(ember)!
  return steer(Math.cos(heading + 0.6), Math.sin(heading + 0.6))
}
const emberOf = (simulation: Simulation) => [...simulation.query(ember, position2D)][0]!

function clearShades(simulation: Simulation) {
  for (const entity of simulation.query(shade)) entity.destroy()
}

/** How long the thread is after flying at a shade with these buttons down. */
const lengthAfter = async (down: string[]) => {
  const { simulation, run } = await start()
  clearShades(simulation)
  run(35, () => steer(1, 0))
  const { x, y } = emberOf(simulation).get(position2D)!
  simulation.spawn(shade({ speed: 0 }), position2D({ x: x + 30, y }))
  run(12, () => steer(1, 0, down))
  const { length } = emberOf(simulation).get(ember)!.thread
  return length
}

describe('a loop', () => {
  test('catches every shade inside it, and pays more for more at once', async () => {
    const { simulation, run } = await start()
    clearShades(simulation)
    emberOf(simulation).set(position2D, { x: 80, y: 220 })
    // The ember turns down and round, so the middle of its circle is below it.
    for (const x of [78, 84]) simulation.spawn(shade({ speed: 0 }), position2D({ x, y: 242 }))
    run(90, circling)
    expect(nightOf(simulation)).toMatchObject({ caught: 2, bestLoop: 2, score: pointsFor(2) })
    expect(pointsFor(3)).toBeGreaterThan(pointsFor(1) * 3)
  })

  test('round the wick burns the thread and catches nothing', async () => {
    const { simulation, run } = await start()
    clearShades(simulation)
    emberOf(simulation).set(position2D, { x: 180, y: 157 })
    simulation.spawn(shade({ speed: 0 }), position2D({ x: 180, y: 184 }))
    let longest = 0
    let burned = false
    run(100, (now) => {
      const { length } = emberOf(now).get(ember)!.thread
      burned ||= longest > 10 && length < 3
      longest = Math.max(longest, length)
      return circling(now)
    })
    expect(burned).toBe(true)
    expect(nightOf(simulation).caught).toBe(0)
  })
})

describe('a shade', () => {
  test('that reaches the wick dims it', async () => {
    const { simulation, run } = await start()
    clearShades(simulation)
    simulation.spawn(shade({ speed: 1 }), position2D({ x: glade.middle.x + 30, y: glade.middle.y }))
    run(40, still)
    expect(nightOf(simulation).light).toBeLessThan(fullLight)
  })

  test('snaps the thread of an ember that flies into it, but not of one that dashes', async () => {
    expect(await lengthAfter([])).toBeLessThan(4)
    expect(await lengthAfter(['dash'])).toBeGreaterThan(10)
  })

  test('with pincers cuts the older part of a thread', async () => {
    const { simulation, run } = await start()
    clearShades(simulation)
    run(50, () => steer(1, 0))
    const before = emberOf(simulation).get(ember)!.thread
    simulation.spawn(shade({ kind: 'snipper', speed: 0.1 }), position2D(before[10]!))
    run(2, () => steer(1, 0))
    const after = emberOf(simulation).get(ember)!.thread
    expect(after.length).toBeLessThan(before.length - 5)
    expect(after.length).toBeGreaterThan(5)
  })
})

describe('a whole night', () => {
  test('is lost when nobody helps the wick', async () => {
    const { state, run } = await start()
    run(6000, still)
    expect(state().outcome).toBe('lose')
  })

  test('can be won by looping the shades', async () => {
    const { simulation, state, run } = await start()
    run(6000, careful)
    expect(state().outcome).toBe('win')
    expect(nightOf(simulation).caught).toBeGreaterThan(20)
  })

  test('ends the same way every time it is replayed from its seed and inputs', async () => {
    const film: Inputs[] = []
    const first = await start(9)
    first.run(1500, (simulation) => {
      const inputs = careful(simulation)
      film.push(inputs)
      return inputs
    })
    const ended = hashState(first.state())
    const second = await start(9)
    let frame = 0
    second.run(1500, () => film[frame++]!)
    expect(hashState(second.state())).toBe(ended)
  })
})
