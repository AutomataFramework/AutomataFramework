import { expect, test } from 'bun:test'
import {
  type Entity,
  type Game,
  type Play,
  type PlayerInput,
  type RollbackMessage,
  createRollbackSession,
  defineGame,
  drawFrame,
  engineFor,
  gameFromPlan,
  openRenderer,
  position2D,
  provide,
  hashState,
  heldTicks,
  isDown,
  playersJoined,
  playersLeft,
  randomInteger,
  recordPlay,
  release,
  replayPlay,
  serialize,
  stick,
  takePress,
  wasPressed,
} from '../../../src/index.ts'
import { forAll } from '../../lib/property.ts'

const idle: PlayerInput = { down: [], sticks: {} }
const jump: PlayerInput = { down: ['jump'], sticks: {}, early: { jump: 3 } }
const read = () => idle
const start = { players: 2, seed: 123 }
const game: Game<{ total: number; changes: string[] }> = {
  init: () => ({ total: 0, changes: [] }),
  update(state, _inputs, simulation) {
    for (const { id } of state.players) {
      if (isDown(simulation, 'jump', id))
        state.game.total += randomInteger(state, 1, 5) + heldTicks(simulation, 'jump', id)
      if (wasPressed(simulation, 'jump', id)) state.game.total += 3
      if (state.tick % 4 === 0 && takePress(simulation, 'jump', id)) state.game.total += 13
      state.game.total += stick(simulation, 'move', id)[0] * (id + 1)
    }
    for (const id of playersLeft()) state.game.changes.push(`left ${id} at ${state.tick}`)
    for (const id of playersJoined()) state.game.changes.push(`joined ${id} at ${state.tick}`)
    return state
  },
}
const remote = (from: number, ...list: PlayerInput[]): RollbackMessage => ({
  type: 'inputs',
  place: 1,
  from,
  list,
  at: from - 2,
})

test('200 seeded networks agree with straight play at every hash and on every recorded byte', () => {
  forAll((dice, seed) => {
    const players = 2 + (seed % 3)
    const places = Array.from({ length: players }, (_, index) => index)
    const ticks = 600
    const samples = places.map(() =>
      Array.from({ length: ticks }, () =>
        dice.pick([idle, jump, { down: [], sticks: { move: [1, 0] } } as PlayerInput]),
      ),
    )
    const straight = recordPlay(game, { players, seed })
    const expected: Play['end'][] = []
    for (let tick = 0; tick < ticks; tick++) {
      const state = straight.push(samples.map((inputs) => inputs[tick - 2] ?? idle))
      if (state.tick % 30 === 0) expected.push({ tick: state.tick, hash: hashState(state) })
    }
    const bytes = JSON.stringify({ ...straight.finish(), whole: true })
    const scheduled = new Map<number, (() => void)[]>()
    let frame = 0
    const peers = places.map((place) => {
      const hashes: Play['end'][] = []
      const session = createRollbackSession(
        game,
        { players, seed },
        {
          place,
          hash: (entry) => hashes.push(entry),
          send(input) {
            for (const other of peers) {
              if (other.place === place) continue
              const delivery = frame + dice.int(12)
              const queue = scheduled.get(delivery) ?? []
              queue.push(() => other.session.receive({ type: 'inputs', ...input }))
              scheduled.set(delivery, queue)
            }
          },
        },
      )
      return { place, hashes, session }
    })
    let peak = 0
    for (; frame < 800; frame++) {
      for (const { session, place } of peers) {
        session.advance(session.state.tick < ticks ? () => samples[place]?.[session.state.tick] ?? idle : undefined)
        peak = Math.max(peak, session.mementos)
      }
      for (const deliver of scheduled.get(frame) ?? []) deliver()
      scheduled.delete(frame)
      if (peers.every(({ session }) => session.confirmed === ticks)) break
    }
    expect(peak).toBe(13)
    for (const { session, hashes } of peers) {
      expect(session.rollbacks).toBeGreaterThan(0)
      expect(hashes).toEqual(expected)
      const play = session.play()
      expect(JSON.stringify(play)).toBe(bytes)
      const replay = replayPlay(game, play)
      expect(replay.same).toBe(true)
      expect(serialize(session.state)).toEqual(serialize(replay.state))
      release(session.context)
    }
  }, 200)
}, 120_000)

test('waits at twelve guesses, then corrects all twelve and advances in a single call', () => {
  let calls = 0
  let reads = 0
  const session = createRollbackSession(
    {
      ...game,
      update(state, inputs, simulation) {
        calls++
        return game.update(state, inputs, simulation)
      },
    },
    start,
    { place: 0 },
  )
  for (let tick = 0; tick < 20; tick++)
    session.advance(() => {
      reads++
      return idle
    })
  expect([session.confirmed, session.state.tick, reads, session.waiting]).toEqual([2, 14, 14, true])
  calls = 0
  session.receive(remote(2, jump))
  session.advance(read)
  expect(calls).toBe(13)
  expect([session.confirmed, session.state.tick]).toEqual([3, 15])
  expect(session.capture().presses[1]?.jump?.age).toBe(0)
  expect(session.context.presses[1]?.jump?.age).toBe(12)
  session.receive(remote(3, jump))
  session.advance(read)
  expect(session.rollbacks).toBe(1)
  release(session.context)
})

test('skips one in ten after thirty consecutive ticks ahead, then resumes full speed', () => {
  const session = createRollbackSession(game, start, { place: 0 })
  const skipped = []
  for (let frame = 0; frame < 65; frame++) {
    const before = session.state.tick
    session.receive({
      type: 'inputs',
      place: 1,
      from: before,
      list: [idle],
      at: frame < 55 ? Math.max(0, before - 2) : before,
    })
    session.advance(read)
    if (session.state.tick === before) skipped.push(frame)
  }
  expect(skipped).toEqual([32, 42, 52])
  release(session.context)
})

test('idle, gone and back override predictions and only the relay can change presence', () => {
  const session = createRollbackSession(game, { ...start, players: 3, here: [0, 1] }, { place: 0 })
  session.receive(remote(2, { ...jump, away: true }))
  for (let tick = 0; tick < 10; tick++) session.advance(read)
  expect(session.state.players).toEqual([{ id: 0 }, { id: 1 }])
  session.receive({ type: 'idle', place: 1, from: 3, to: 5 })
  session.receive({ type: 'gone', place: 1, tick: 6 })
  session.advance()
  expect(session.state.players).toEqual([{ id: 0 }])
  expect(session.confirmed).toBe(10)
  session.receive({ type: 'back', place: 1, tick: 11 })
  session.receive(remote(11, jump))
  session.advance(read)
  expect(session.state.players).toEqual([{ id: 0 }])
  session.advance(read)
  expect(session.state.game.changes).toEqual(['left 1 at 6', 'joined 1 at 11'])
  expect(session.confirmed).toBe(12)
  expect(replayPlay(game, session.play()).same).toBe(true)
  release(session.context)
})

test('a keeper sends only its confirmed state and catch-up replays at most ten inputs per frame', () => {
  const hashes: Play['end'][] = []
  const keeper = createRollbackSession(game, start, { place: 0, hash: (entry) => hashes.push(entry) })
  const peer = createRollbackSession(game, start, { place: 1, hash: (entry) => hashes.push(entry) })
  keeper.receive(remote(2, jump, jump, jump, jump))
  for (let tick = 0; tick < 12; tick++) keeper.advance(() => jump)
  const saved = keeper.capture()
  expect(saved.tick).toBe(6)
  const messages: RollbackMessage[] = [0, 1].map((place) => ({
    type: 'inputs',
    place,
    from: 6,
    list: Array.from({ length: 54 }, () => jump),
    at: 60,
  }))
  for (const message of messages) keeper.receive(message)
  peer.restore(JSON.parse(JSON.stringify(saved)), messages)
  for (let tick = 12; tick < 60; tick++) keeper.advance(() => jump)
  for (const tick of [16, 26, 36, 46, 56, 60]) {
    peer.catchUp(60)
    expect(peer.confirmed).toBe(tick)
  }
  expect(hashes.map((entry) => entry.tick)).toEqual([30, 60, 30, 60])
  expect(hashes.slice(2)).toEqual(hashes.slice(0, 2))
  expect(peer.capture()).toEqual(keeper.capture())
  expect(peer.play().whole).toBe(false)
  release(keeper.context)
  release(peer.context)
})

test('keeps thirteen snapshots and only the most recent 36,000 confirmed inputs', () => {
  const session = createRollbackSession(game, { players: 1, seed: 7 }, { place: 0 })
  for (let tick = 0; tick < 36_000; tick++) session.advance(read)
  expect(session.play().whole).toBe(true)
  session.advance(read)
  const play = session.play()
  expect(play.whole).toBe(false)
  expect(play.runs).toEqual([[36_000, [idle]]])
  expect(play.end.tick).toBe(36_001)
  expect(session.mementos).toBe(13)
  release(session.context)
})

test('catching up after a wait shares the thirteen-step budget and sends delayed local inputs', () => {
  let calls = 0
  const sent: number[] = []
  const session = createRollbackSession(
    {
      ...game,
      update(state, inputs, simulation) {
        calls++
        return game.update(state, inputs, simulation)
      },
    },
    start,
    { place: 0, send: ({ from }) => sent.push(from) },
  )
  for (let tick = 0; tick < 14; tick++) session.advance(read)
  session.receive(remote(2, ...Array.from({ length: 30 }, () => jump)))
  calls = 0
  session.catchUp(30, read)
  expect(calls).toBe(13)
  expect(session.confirmed).toBe(15)
  session.catchUp(30, read)
  expect(session.confirmed).toBe(25)
  session.catchUp(30, read)
  expect(session.confirmed).toBe(30)
  expect(sent).toEqual(Array.from({ length: 30 }, (_, index) => index + 2))
  release(session.context)
})

test('restoring an earlier keeper tick preserves the shared recording prefix and rejoins the same run', () => {
  const session = createRollbackSession(game, start, { place: 0 })
  session.receive(remote(2, ...Array.from({ length: 10 }, read)))
  for (let tick = 0; tick < 5; tick++) session.advance(read)
  const saved = session.capture()
  for (let tick = 0; tick < 7; tick++) session.advance(read)
  const expected = session.play()
  session.restore(
    saved,
    [0, 1].map((place) => ({ type: 'idle', place, from: 5, to: 11 })),
  )
  session.catchUp(12)
  expect(session.play()).toEqual(expected)
  release(session.context)
})

test('a turned device sends no actions and returns on the next ordinary input', () => {
  const session = createRollbackSession(game, start, { place: 0 })
  session.receive(remote(2, { ...jump, turned: true }, idle))
  for (let tick = 0; tick < 4; tick++) session.advance(read)
  expect(session.state.game.changes).toEqual(['left 1 at 2', 'joined 1 at 3'])
  expect(session.state.game.total).toBe(0)
  expect(replayPlay(game, session.play()).same).toBe(true)
  release(session.context)
})

const sample = (point: { x: number }) => point.x
const location = (actor: Entity) => actor.get(position2D)!.x

test('corrected ticks keep entity and camera motion but a loaded memento cuts both', async () => {
  let picture: number[] = []
  const source = defineGame<[], { point: { x: number } }>({
    traits: [position2D],
    start(_start, simulation) {
      simulation.spawn(position2D({ x: 0, y: 0 }))
      return { point: { x: 0 } }
    },
    systems: {
      onTick: [
        (simulation) => {
          const { point } = simulation.game
          point.x += isDown(simulation, 'jump', 1) ? 10 : 2
          simulation.query(position2D)[0]!.set(position2D, { x: point.x })
        },
      ],
      onPrepare: [
        (view, renderer) => {
          const { point } = view.game
          const actor = view.query(position2D)[0]!
          const previous = [
            renderer.previous(actor, location),
            renderer.previous({ x: point.x }, sample, 'camera', 'frame'),
            renderer.previous(point, sample),
          ]
          picture = previous.map((from) => point.x + ((from ?? point.x) - point.x) * (1 - renderer.tickProgress))
        },
      ],
    },
  })
  const { plan } = await engineFor(source).build()
  const renderer = await openRenderer(plan, { parent: {} as HTMLElement })
  const rendered = gameFromPlan(source, plan, renderer)
  const session = createRollbackSession(rendered, start, { place: 0 })
  const frame = () => provide(session.context, () => drawFrame(rendered, session.state, 0, 0.5))
  try {
    for (let tick = 0; tick < 4; tick++) {
      session.advance(read)
      frame()
    }
    expect(picture).toEqual([7, 7, 7])
    session.receive(remote(2, jump, idle))
    session.advance(read)
    frame()
    expect(session.rollbacks).toBe(1)
    expect(session.state.game.point.x).toBe(18)
    expect(picture).toEqual([17, 13, 18])
    session.restore(session.capture(), [])
    session.advance(read)
    frame()
    expect(picture).toEqual([18, 18, 18])
  } finally {
    release(session.context)
    plan.destroy()
  }
})
