import { expect, test } from 'bun:test'
import { type PlayerInput, createRollbackSession, position2D, release } from '../../../src/index.ts'

const input = (): PlayerInput => ({ down: ['jump'], sticks: { move: [1, 0] }, early: { jump: 3 } })
function change(actions: PlayerInput) {
  actions.down.length = 0
  actions.sticks.move![0] = -1
  actions.early!.jump = 0
}

test('sent, received and simulated inputs cannot rewrite a correction or its snapshot', () => {
  const session = createRollbackSession(
    {
      init(_start, world) {
        world.spawn(position2D({ x: 1, y: 0 }))
        return { scores: [0] }
      },
      update(state) {
        return state
      },
    },
    { players: 2, seed: 1 },
    { place: 0, send: ({ list }) => change(list[0]!) },
  )
  const local = input()
  const remote = input()
  for (let tick = 0; tick < 3; tick++) session.advance(() => local)
  expect(local).toEqual(input())
  change(session.context.now[0]!)
  session.receive({ type: 'inputs', place: 1, from: 2, at: 2, list: [remote] })
  change(remote)
  session.advance()
  expect(session.rollbacks).toBe(1)
  expect(session.context.now).toEqual([input(), input()])
  const saved = session.capture()
  change(session.context.now[1]!)
  session.context.presses[1]!.jump!.taken = true
  session.state.game.scores[0] = 10
  for (const entity of session.state.world.query(position2D)) entity.set(position2D, { x: 7 })
  expect(session.capture()).toEqual(saved)
  expect(saved.now).toEqual([input(), input()])
  expect(saved.state.entities).toEqual([{ position2D: { x: 1, y: 0 } }])
  change(saved.now[0]!)
  saved.state.entities!.length = 0
  expect(session.capture().now).toEqual([input(), input()])
  expect(session.capture().state.entities).toHaveLength(1)
  release(session.context)
})
