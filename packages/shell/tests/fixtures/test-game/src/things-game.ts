import { clear, drawSet, shape } from '@automataframework/2d'
import {
  type Game,
  type State,
  content,
  isDown,
  lose,
  playing,
  position,
  set,
  stick,
  trait,
  win,
} from '@automataframework/core'

// The test game again, built the ECS way (`?things`): the stars and the players are entities in the world, and the
// score and the timer are in the store. Systems run it; the 2d draw system draws it.
type Level = { stars: [number, number][]; seconds: number }
type Store = { score: number; ticksLeft: number; seconds: number }

const star = trait('star')
const player = trait('player', { number: 0 })

/** The level's stars and one square per player. */
function spawn(state: State<Store>): void {
  const level = content<Level>('level')
  for (const [x, y] of level.stars)
    state.world.spawn(star, position({ x, y }), shape({ kind: 'circle', radius: 9, color: '#ffd23f' }))
  for (let number = 0; number < state.players.length; number += 1)
    state.world.spawn(
      player({ number }),
      position({ x: 40, y: 170 + number * 60 }),
      shape({ kind: 'rect', width: 16, height: 16, color: '#ffffff' }),
    )
}

/** Each player's square walks toward the finger (player 1) or along their stick. */
function move(state: State<Store>): void {
  state.world.query(player, position).updateEach(([who, at]) => {
    const pointing = who.number === 0 && isDown('pointer')
    const [dx, dy] = pointing
      ? [stick('pointer')[0] - at.x - 8, stick('pointer')[1] - at.y - 8]
      : stick('move', who.number)
    const length = Math.hypot(dx, dy)
    if (length === 0) return
    at.x += (dx / Math.max(1, length)) * 3
    at.y += (dy / Math.max(1, length)) * 3
    // The square stays in the 640 by 360 picture: held against an edge, it waits there.
    at.x = Math.min(Math.max(at.x, 0), 640 - 16)
    at.y = Math.min(Math.max(at.y, 0), 360 - 16)
  })
}

/** A star a square touches is caught: it goes, and the score goes up through the store. */
function catchStars(state: State<Store>): void {
  const squares = state.world.query(player, position).map((entity) => entity.get(position))
  for (const entity of state.world.query(star, position)) {
    const at = entity.get(position)
    if (!at || !squares.some((square) => square && Math.hypot(at.x - square.x - 8, at.y - square.y - 8) < 14)) continue
    entity.destroy()
    state.store.setKey('score', state.game.score + 1)
  }
}

/** The timer: ticks through the store, and whole seconds written in place, which the HUD still shows. */
function clock(state: State<Store>): void {
  state.store.setKey('ticksLeft', state.game.ticksLeft - 1)
  state.game.seconds = Math.max(0, Math.ceil(state.game.ticksLeft / 60))
}

function end(state: State<Store>): void {
  if (state.world.query(star).length === 0) win(state)
  else if (state.game.ticksLeft <= 0) lose(state)
}

export const thingsGame: Game<Store> = {
  init() {
    const level = content<Level>('level')
    return { score: 0, ticksLeft: level.seconds * 60, seconds: level.seconds }
  },
  update: (state) => state,
  draw() {
    clear('#1c2b3a')
  },
  systems: {
    start: [set('spawn', [spawn])],
    update: [
      set('move', [move]),
      set('catch stars', [catchStars], { after: 'move' }),
      set('clock', [clock], { when: playing }),
    ],
    late: [set('end', [end])],
    draw: [drawSet],
  },
}
