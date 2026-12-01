// A game that keeps its things in its Koota world: 200 at the start, some added and some removed as it plays.
import type { Entity } from 'koota'
import { type Game, type Inputs, isDown, random, relation, trait } from '../../../src/index.ts'

export const position = trait('position', { x: 0, y: 0 })
export const health = trait('health', { hp: 10 })
export const enemy = trait('enemy')
export const follows = relation('follows', { exclusive: true })

export type G = { spawned: number }
export const worldGame: Game<G> = {
  init(_start, world) {
    let last: Entity | undefined
    for (let n = 0; n < 200; n += 1) {
      const made = world.spawn(position({ x: n, y: n * 2 }), health({ hp: 10 + (n % 7) }))
      if (n % 3 === 0) made.add(enemy)
      if (last !== undefined && n % 5 === 0) made.add(follows(last))
      last = made
    }
    return { spawned: 200 }
  },
  update(state) {
    const all = state.world.query(position)
    if (isDown('right')) all.updateEach(([p]) => void (p.x += 1))
    if (isDown('jump')) {
      const victim = all[Math.floor(random(state) * all.length)]
      victim?.destroy()
      state.world.spawn(position({ x: Math.floor(random(state) * 100), y: 0 }), enemy)
      state.game.spawned += 1
    }
    return state
  },
}

export const none: Inputs = [{ down: [], sticks: {} }]
export const right: Inputs = [{ down: ['right'], sticks: {} }]
export const jump: Inputs = [{ down: ['right', 'jump'], sticks: {} }]
