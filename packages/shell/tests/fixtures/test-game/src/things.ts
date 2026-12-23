import type { Simulation } from '@automataframework/core'
import { drawRect2D, shape2D } from '@automataframework/2d'
import {
  type GameDefinition,
  type State,
  type Renderer,
  type SimulationView,
  heldTicks,
  hint,
  nearestIndex2D,
  nextLit,
  position2D,
  set,
  ticksFromSeconds,
  wasPressed,
} from '@automataframework/core'

/**
 * Used by the tests (step 10a), behind the test switch `?things=N`: a chest by the square's start with its first N
 * actions (1, 3 or 7), and with `&near=2` or `&near=3` a sign and a box right by it. Standing within reach of a thing,
 * the game asks for one hint per action, nearest thing first, and keeps the lit one in its state (so saves and replays
 * agree); `use` does the lit one, `next` lights the next (Tap Next, hold Next). "Open" is held for 30 ticks.
 */
type Thing = {
  name: string
  at: { x: number; y: number }
  actions: string[]
  colour: string
  box?: { x: number; y: number; width: number; height: number }
}
type Kept = { used: string[]; lit: number; reach: string }
const chestActions = ['look', 'open', 'lock', 'push', 'paint', 'nameIt', 'break']
const holdTicks = 30
const reachPx = 40
/** The marker goes this far above a thing's middle. */
const above = 22

function drawnBox({ at, box }: Thing) {
  return box ?? { x: at.x - 10, y: at.y - 8, width: 20, height: 16 }
}

function thingsFor(search: string): Thing[] {
  const query = new URLSearchParams(search)
  if (query.has('helpersBoard'))
    return [
      {
        name: 'chest',
        at: { x: 243, y: 253 },
        actions: ['open'],
        colour: '#a8642a',
        box: { x: 216.5, y: 226, width: 53, height: 54 },
      },
      {
        name: 'sign',
        at: { x: 320, y: 255 },
        actions: ['read', 'turnIt'],
        colour: '#e8d9b0',
        box: { x: 299, y: 230, width: 46, height: 50 },
      },
    ]
  const count = Number(query.get('things') ?? 0)
  if (count <= 0) return []
  const all: Thing[] = [
    { name: 'chest', at: { x: 200, y: 178 }, actions: chestActions.slice(0, count), colour: '#a8642a' },
    { name: 'sign', at: { x: 228, y: 178 }, actions: ['read', 'turnIt'], colour: '#e8d9b0' },
    { name: 'box', at: { x: 172, y: 178 }, actions: ['lift', 'kick'], colour: '#8a8f99' },
  ]
  return all.slice(0, Number(query.get('near') ?? 1))
}

/** The things in reach of the square's middle, nearest first (the first on a tie). */
function inReach(things: Thing[], from: { x: number; y: number }): Thing[] {
  const near = things.filter(
    (one) => (one.at.x - from.x) ** 2 + (one.at.y - from.y) ** 2 < (one.box ? 50 : reachPx) ** 2,
  )
  const ordered: Thing[] = []
  while (near.length > 0)
    ordered.push(
      ...near.splice(
        nearestIndex2D(
          from,
          near.map((one) => one.at),
        ),
        1,
      ),
    )
  return ordered
}

/** The test game with things to use, when its test switch asks for them; else the game as it is. */
export function withThings<GameState>(game: GameDefinition<GameState>, search: string): GameDefinition<GameState> {
  const things = thingsFor(search)
  if (things.length === 0) return game
  const seconds = Number(new URLSearchParams(search).get('seconds') ?? 60)
  type Both = GameState & Kept
  function use(state: State<Both>, _inputs: unknown, simulation: Simulation<Both>): void {
    // The first player's square: the one thing with a place and no shape (the stars have one).
    const square = simulation.entities
      .query(position2D)
      .find((entity) => !entity.has(shape2D))
      ?.get(position2D)
    if (!square) return
    const reach = inReach(things, { x: square.x + 8, y: square.y + 8 })
    const names = reach.map((one) => one.name).join()
    // What is in reach changed: the nearest thing's first action is lit again.
    let lit = names === state.game.reach ? state.game.lit : 0
    const counts = reach.map((one) => one.actions.length)
    lit = nextLit(lit, counts, wasPressed(simulation, 'next'), heldTicks(simulation, 'next'))
    const all = reach.flatMap((one) => one.actions.map((action) => ({ thing: one, action })))
    const chosen = all[lit]
    const holding = chosen?.action === 'open' ? Math.min(1, heldTicks(simulation, 'use') / holdTicks) : undefined
    for (const [index, { thing, action }] of all.entries())
      hint(simulation, {
        label: action,
        thing: thing.name,
        at: { x: thing.at.x, y: thing.box ? 204 : thing.at.y - above },
        box: drawnBox(thing),
        lit: index === lit,
        ...(action === 'open' ? { hold: index === lit ? (holding ?? 0) : 0 } : {}),
      })
    const done =
      chosen && (chosen.action === 'open' ? heldTicks(simulation, 'use') === holdTicks : wasPressed(simulation, 'use'))
        ? [...state.game.used, `${chosen.thing.name}:${chosen.action}`]
        : state.game.used
    simulation.game.lit = lit
    simulation.game.reach = names
    if (done !== state.game.used) simulation.game.used = done
  }
  function draw(_simulation: SimulationView, renderer: Renderer): void {
    for (const one of things) {
      const { x, y, width, height } = drawnBox(one)
      drawRect2D(renderer, x, y, width, height, one.colour)
    }
  }
  const both = game as unknown as GameDefinition<Both>
  return {
    ...both,
    // A minute to play, so a journey that does every action by every control ends before the round does; `&seconds=N`
    // makes it N, for a journey that plays a round to its end and watches it again.
    start: (start, simulation) => ({
      ...(both.start!(start, simulation) as Both),
      used: [],
      lit: 0,
      reach: '',
      ticksLeft: ticksFromSeconds(seconds),
      seconds,
    }),
    systems: {
      ...both.systems,
      update: [...(both.systems?.update ?? []), set('things', [use], { after: 'move' })],
      onPrepare: [...(both.systems?.onPrepare ?? []), draw],
    },
  } as unknown as GameDefinition<GameState>
}
