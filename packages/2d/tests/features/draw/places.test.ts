import { beforeEach, expect, mock, test } from 'bun:test'
import {
  type Game,
  type Inputs,
  type State,
  drawFrame,
  hashState,
  newState,
  position2D,
  restoreState,
  serialize,
  step,
} from '@automataframework/core'

// Step 8, criterion 4: smooth drawing in 2D (Double Buffer). A draw recorder stands in for PixiJS: it notes where
// each shape, picture and word was drawn.
type Drawn = { kind: string; x: number; y: number; rotation?: number }
const drawn: Drawn[] = []
void mock.module('../../../src/features/shapes/shapes.ts', () => ({
  drawRect2D: (x: number, y: number) => void drawn.push({ kind: 'rect', x, y }),
  drawCircle2D: (x: number, y: number) => void drawn.push({ kind: 'circle', x, y }),
}))
void mock.module('../../../src/features/sprites/sprites.ts', () => ({
  drawSprite2D: (_id: string, x: number, y: number, options: { rotation: number }) =>
    void drawn.push({ kind: 'sprite', x, y, rotation: options.rotation }),
}))
void mock.module('../../../src/features/text/text.ts', () => ({
  drawText2D: (_words: string, x: number, y: number) => void drawn.push({ kind: 'text', x, y }),
}))
const { drawSet2D, noteDrawnPlaces2D, shape2D, sprite2D } = await import('../../../src/features/draw/draw.ts')

beforeEach(() => {
  drawn.length = 0
})

const none: Inputs = [{ down: [], sticks: {} }]
const toRadians = (degrees: number): number => (degrees * Math.PI) / 180

type Mover = { made: number }
// One square that moves 60 px right a tick and a picture that turns 20 degrees a tick from 350; from tick 1 on, a new
// circle is made each tick at x 500.
function mover(): Game<Mover> {
  return {
    init(_start, world) {
      world.spawn(position2D({ x: 0, y: 10 }), shape2D({ kind: 'rect', width: 8, height: 8, color: '#fff' }))
      world.spawn(position2D({ x: 100, y: 100 }), sprite2D({ id: 'arrow', rotation: toRadians(350) }))
      // A thing with no place is never drawn.
      world.spawn(shape2D({ kind: 'rect', width: 1, height: 1, color: '#000' }))
      return { made: 0 }
    },
    update(state: State<Mover>) {
      for (const entity of state.world.query(position2D, shape2D)) {
        const at = entity.get(position2D) as { x: number; y: number }
        if (entity.get(shape2D)?.kind === 'rect') entity.set(position2D, { x: at.x + 60, y: at.y })
      }
      for (const entity of state.world.query(position2D, sprite2D)) {
        const picture = entity.get(sprite2D) as { rotation: number }
        entity.set(sprite2D, { ...picture, rotation: picture.rotation + toRadians(20) })
      }
      if (state.tick >= 1) state.world.spawn(position2D({ x: 500, y: 0 }), shape2D({ kind: 'circle', radius: 2 }))
      return state
    },
    systems: { draw: [drawSet2D] },
  }
}

const rects = (): number[] => drawn.filter((one) => one.kind === 'rect').map((one) => one.x)
const turn = (): number => drawn.find((one) => one.kind === 'sprite')?.rotation as number

function begun(): { game: Game<Mover>; state: State<Mover>; off: () => void } {
  const game = mover()
  const off = noteDrawnPlaces2D()
  return { game, state: newState(game, { players: 1, seed: 1 }), off }
}

test('a thing moving 60 px a tick is drawn 15 px on at share 0.25, and at its place at share 1', () => {
  const { game, state, off } = begun()
  const next = step(game, state, none)
  drawFrame(game, next, 0.25)
  expect(rects()).toEqual([15])
  drawn.length = 0
  drawFrame(game, next, 1)
  expect(rects()).toEqual([60])
  drawn.length = 0
  drawFrame(game, next)
  expect(rects()).toEqual([60])
  off()
})

test('a thing made this tick is drawn at its place', () => {
  const { game, state, off } = begun()
  let next = step(game, state, none)
  next = step(game, next, none)
  drawFrame(game, next, 0.5)
  expect(drawn.filter((one) => one.kind === 'circle').map((one) => one.x)).toEqual([500])
  off()
})

test('after a new game everything is at its place, whatever the share', () => {
  const { game, state, off } = begun()
  step(game, state, none)
  const fresh = newState(game, { players: 1, seed: 1 })
  // The new game's tick is 0; even a state one tick on from the noted tick would not blend.
  fresh.tick = 1
  drawFrame(game, fresh, 0.5)
  expect(rects()).toEqual([0])
  off()
})

test('a state put back on exactly the noted tick plus 1 draws everything at its place', () => {
  const { game, state, off } = begun()
  // The square is at x 60 in the saved state.
  const saved = structuredClone(serialize(step(game, state, none)))
  // Play on to tick 3: the places noted are tick 2's (the square at x 120).
  let next = newState(game, { players: 1, seed: 1 })
  for (let n = 0; n < 3; n += 1) next = step(game, next, none)
  // Put back with tick 3, the noted tick plus 1: the tick alone would blend from x 120 and draw it at 90.
  const back = restoreState<Mover>({ ...saved, tick: 3 })
  if (!back.ok) throw new Error(back.missing)
  drawFrame(game, back.state, 0.5)
  expect(rects()).toEqual([60])
  off()
})

test('after a load (a restore) everything is at its place, whatever the share', () => {
  const { game, state, off } = begun()
  const saved = structuredClone(serialize(step(game, state, none)))
  const back = restoreState<Mover>(saved)
  if (!back.ok) throw new Error(back.missing)
  for (const share of [0, 0.5, 0.99]) {
    drawn.length = 0
    drawFrame(game, back.state, share)
    expect(rects()).toEqual([60])
  }
  off()
})

test('a turn from 350 degrees to 10 passes 0, not 180', () => {
  const { game, state, off } = begun()
  const next = step(game, state, none)
  drawFrame(game, next, 0.5)
  const halfway = turn()
  // Half way between 350 and 370 (10) is 360, which is 0.
  expect(Math.abs(Math.cos(halfway) - 1)).toBeLessThan(1e-9)
  expect(Math.abs(Math.sin(halfway))).toBeLessThan(1e-9)
  off()
})

test('two steps in one frame blend between the last two ticks', () => {
  const { game, state, off } = begun()
  let next = step(game, state, none)
  next = step(game, next, none)
  drawFrame(game, next, 0.5)
  expect(rects()).toEqual([90])
  off()
})

test('a thing with no position2D is not drawn, and nothing is slid with the stage closed', () => {
  const game = mover()
  const next = step(game, newState(game, { players: 1, seed: 1 }), none)
  drawFrame(game, next, 0.25)
  expect(rects()).toEqual([60])
})

function hashAfterTwenty(noting: boolean): string {
  const game = mover()
  const off = noting ? noteDrawnPlaces2D() : () => {}
  let state = newState(game, { players: 1, seed: 1 })
  for (let n = 0; n < 20; n += 1) {
    state = step(game, state, none)
    drawFrame(game, state, 0.5)
  }
  off()
  return hashState(state)
}

test("the state's hash is the same with the places noted or not", () => {
  expect(hashAfterTwenty(true)).toBe(hashAfterTwenty(false))
})
