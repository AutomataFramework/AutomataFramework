// Step 10a, criterion 7: one 600-tick script that calls every game helper each tick and folds what they give into its
// state. Bun runs it as a unit test, and the test game runs it in Chromium and WebKit behind `?helpers`: all three
// must end on the same hash, or a replay recorded on one machine would split on another.
import {
  type Simulation,
  simulationOf,
  takeHints,
  defineGame,
  type Inputs,
  type State,
  add2D,
  chance,
  clamp,
  clampLength2D,
  createContext,
  distance2D,
  ease,
  eases,
  type EaseName,
  hashState,
  heldTicks,
  hint,
  inverseLerp,
  length2D,
  lerp,
  lerp2D,
  moveToward2D,
  nearestIndex2D,
  newState,
  nextLit,
  normalize2D,
  provide,
  random,
  randomInteger,
  randomPick,
  release,
  scale2D,
  secondsFromTicks,
  stateMachine,
  step,
  subtract2D,
  ticksFromSeconds,
  timerAfter,
  timerDone,
  timerLeft,
  timerShare,
  tween,
  wasPressed,
} from '@automataframework/core'

/** The hash all three engines must end on, pinned once from Bun. */
export const agreedHash = '40dda4d169e37b4e'

type Folded = {
  sum: number
  place: { x: number; y: number }
  timer: number
  lit: number
  moves: string[]
  holds: string[]
  picked: string[]
}

const names = Object.keys(eases) as EaseName[]
const moving = stateMachine<Simulation<Folded>>({
  ground: {
    update: (simulation) => {
      simulation.game.sum += 1
    },
  },
  standing: { parent: 'ground' },
  walking: { parent: 'ground', handle: (event) => event === 'stop' },
  opening: {},
})
const holding = stateMachine<Simulation<Folded>>({ empty: {}, star: {} })

const script = defineGame<[], Folded>({
  traits: [],
  kinds: [],
  versions: [],
  start: () => ({ sum: 0, place: { x: 0, y: 0 }, timer: 0, lit: 0, moves: ['standing'], holds: ['empty'], picked: [] }),
  systems: {
    onTick: [
      (simulation) => {
        const state = simulation.state
        const { tick } = state
        const share = random(simulation)
        let sum = clamp(share * 3 - 1) + lerp(-7.3, 11.9, share) + inverseLerp(0.1, 0.9, share)
        for (const name of names) sum += ease(name, share) + tween(1, 2.5, share * 1.2 - 0.1, name)
        const target = { x: randomInteger(state, -50, 50) + share, y: randomInteger(state, -30, 30) / 7 }
        const step2D = lerp2D(add2D(state.game.place, scale2D(target, 0.01)), subtract2D(target, { x: 1, y: 2 }), 0.001)
        const place = moveToward2D(state.game.place, clampLength2D(step2D, 60), 1.7)
        sum +=
          length2D(normalize2D(target)) + distance2D(place, target) + nearestIndex2D(place, [target, step2D, place])
        sum += secondsFromTicks(tick) + ticksFromSeconds(share) + timerLeft(simulation, state.game.timer)
        sum +=
          timerShare(simulation, state.game.timer, 45) +
          heldTicks(simulation, 'use') +
          (chance(simulation, 0.3) ? 1 : 0)
        const rang = timerDone(simulation, state.game.timer)
        const timer = rang ? timerAfter(simulation, 30 + (tick % 17)) : state.game.timer
        const lit = nextLit(state.game.lit, [3, 1, 2], wasPressed(simulation, 'next'), heldTicks(simulation, 'next'))
        const hints = [{ label: 'open', at: target, lit: true }]
        for (const item of hints) hint(simulation, item)
        sum += hints.length
        const [moves, holds] = [[...state.game.moves], [...state.game.holds]]
        if (wasPressed(simulation, 'use')) moving.push(moves, 'opening', simulation)
        else if (rang && !moving.pop(moves, simulation))
          moving.replace(moves, tick % 2 ? 'walking' : 'standing', simulation)
        if (moving.handle(moves, 'stop', simulation))
          holding.replace(holds, holding.isIn(holds, 'star') ? 'empty' : 'star', simulation)
        moving.update(moves, simulation)
        const picked = randomPick(state, ['apple', 'pear', 'plum']) ?? 'none'
        Object.assign(state.game, {
          sum: state.game.sum + sum,
          place,
          timer,
          lit,
          moves,
          holds,
          picked: [...state.game.picked.slice(-4), picked],
        })
      },
    ],
  },
})

/** `use` down 9 ticks in every 37, `next` 3 in every 23 and held 30 ticks once around tick 400. */
const inputsAt = (tick: number): Inputs => [
  {
    down: [...(tick % 37 < 9 ? ['use'] : []), ...(tick % 23 < 3 || (tick >= 400 && tick < 430) ? ['next'] : [])],
    sticks: {},
  },
]

/** Plays the script for 600 ticks in a context of its own, so it never touches a game running on the page. */
export function helpersHash(): string {
  const own = createContext()
  try {
    return provide(own, () => {
      let state = newState(script, { players: 1, seed: 20261216 })
      const simulation = simulationOf(own)!
      for (let tick = 0; tick < 600; tick += 1) {
        state = step(script, state, inputsAt(tick))
        const hints = takeHints(simulation)
        if (hints.length !== 1 || hints[0]?.label !== 'open') throw Error('Missing or repeated hint on tick ' + tick)
      }
      return hashState(state as State<unknown>)
    })
  } finally {
    release(own)
  }
}
