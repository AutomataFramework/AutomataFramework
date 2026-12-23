import { expect, test } from 'bun:test'
import { z } from 'zod'
import {
  createEngine,
  createSimulation,
  hashState,
  step,
  swapContent,
  sharedCache,
  Events,
  observe,
  kind,
  randomInteger,
  newState,
  set,
  isDown,
  type Game,
  type Inputs,
  type Simulation,
  sharedObject,
  rendererShared,
  openRenderer,
} from '../../../src/index.ts'

const start = { players: 1, seed: 17 }
const level = kind({ name: 'level', format: 1, path: 'content/{id}.json', schema: z.object({ coins: z.number() }) })
function readLevel(coins: number) {
  const manifest = {
    format: 1,
    id: 'game',
    name: 'Game',
    size: [320, 180],
    languages: ['en'],
    start: 'play',
    content: [{ id: 'hall', kind: 'level', path: 'content/hall.json' }],
    assets: [],
  }
  return async (path: string) =>
    new TextEncoder().encode(
      JSON.stringify(path === 'automata.json' ? manifest : { format: 1, id: 'hall', kind: 'level', coins }),
    )
}

test('swapping content drops caches before observers and never changes files inside a tick', async () => {
  const calls: string[] = []
  const cache = sharedCache('map', {
    create: (simulation) => ({ coins: simulation.content(level, 'hall').coins }),
    stop: (item) => {
      calls.push('stop ' + item.coins)
    },
  })
  const changed = await createEngine()
    .kinds(level)
    .build({ read: readLevel(2) })
  const { plan, content } = await createEngine()
    .kinds(level)
    .shared(cache)
    .observers(
      observe(Events.contentReloaded, (simulation, { ids }) => {
        calls.push(ids.join(',') + ' ' + simulation.shared(cache).coins)
      }),
    )
    .systems<{ coins: number }>({
      onStart: [
        (simulation) => {
          simulation.state.game = { coins: 0 }
        },
      ],
      onTick: [
        (simulation) => {
          const before = simulation.content(level, 'hall')
          expect(() => swapContent(simulation, changed.content)).toThrow(/between ticks/)
          expect(simulation.content(level, 'hall')).toBe(before)
          simulation.game.coins += simulation.shared(cache).coins
        },
      ],
    })
    .build({ read: readLevel(1) })
  expect(plan.kinds.get('level')).toBe(level)
  expect(Object.isFrozen(content.get(level, 'hall'))).toBe(true)
  expect(changed.content.hash).not.toBe(content.hash)
  const kept = createSimulation(plan, content, start)
  const dropped = createSimulation(plan, content, start)
  for (let tick = 0; tick < 12; tick++) {
    if (tick === 6) {
      calls.length = 0
      expect(swapContent(kept, changed.content)).toEqual(['hall'])
      expect(calls).toEqual(['stop 1', 'hall 2'])
      swapContent(dropped, changed.content)
    }
    step(kept, [])
    step(dropped, [])
    expect(swapContent(dropped, tick < 6 ? content : changed.content)).toEqual([])
    expect(hashState(dropped)).toBe(hashState(kept))
  }
  expect(kept.game).toEqual({ coins: 18 })
  plan.destroy()
})

test('the old calls and explicit simulation match the seeded parent hashes at every checkpoint', async () => {
  type Score = { score: number }
  const game: Game<Score> = {
    init: () => ({ score: 0 }),
    systems: {
      update: [
        set('bonus', [
          (state, _inputs, active: Simulation) => {
            if (isDown(active, 'jump')) state.game.score += 2
          },
        ]),
      ],
    },
    update(state) {
      state.game.score += randomInteger(state, 0, 3)
      return state
    },
  }
  const { plan, content } = await createEngine()
    .systems<Score>({
      onStart: [
        (simulation) => {
          simulation.state.game = { score: 0 }
        },
      ],
      onTick: [
        (simulation) => {
          if (simulation.input.isDown('jump')) simulation.game.score += 2
          simulation.game.score += randomInteger(simulation.state, 0, 3)
        },
      ],
    })
    .build()
  using simulation = createSimulation(plan, content, start)
  let state = newState(game, start)
  const checkpoints = new Map([
    [0, '025b5fe4f4effe2f'],
    [1, '93cb433d2d54b0d6'],
    [60, '0fbf1c800466dcc9'],
    [600, '734bb8f00f37ee09'],
  ])
  for (let tick = 0; tick <= 600; tick++) {
    const hash = hashState(state)
    expect(hashState(simulation)).toBe(hash)
    if (checkpoints.has(tick)) expect(hash).toBe(checkpoints.get(tick)!)
    const inputs: Inputs = [{ down: tick % 2 ? [] : ['jump'], sticks: {} }]
    state = step(game, state, inputs)
    step(simulation, inputs)
  }
})

test('renderer stores and empty simulations never exhaust the sixteen world slots', async () => {
  let stopped = 0
  const picture = rendererShared('picture', {
    create: () => ({}),
    stop: () => {
      stopped++
    },
  })
  const { plan, content } = await createEngine().shared(picture).build()
  const renderers = await Promise.all(
    Array.from({ length: 20 }, () => openRenderer(plan, { parent: {} as HTMLElement })),
  )
  const runs = renderers.map((renderer) => {
    renderer.shared(picture)
    return createSimulation(plan, content, start)
  })
  expect(runs[0]!.spawn()).toBeDefined()
  plan.destroy()
  expect(stopped).toBe(20)
})

test('cleanup continues in reverse order after a stop fails, including other simulations', async () => {
  const stopped: string[] = []
  const resource = (name: string) =>
    sharedObject(name, {
      create: () => name,
      save: (value) => value,
      load: () => name,
      stop() {
        stopped.push(name)
        if (name === 'last') throw Error('failed')
      },
    })
  const { plan, content } = await createEngine().shared(resource('first'), resource('last')).build()
  const runs: Simulation[] = [createSimulation(plan, content, start), createSimulation(plan, content, start)]
  expect(() => plan.destroy()).toThrow(AggregateError)
  expect(stopped).toEqual(['last', 'first', 'last', 'first'])
  for (const run of runs) expect(() => run.game).toThrow(/destroyed/)
})
