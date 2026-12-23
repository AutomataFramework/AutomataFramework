// A game that keeps its things in its Koota world: 200 at the start, some added and some removed as it plays.
import type { Entity } from 'koota'
import { type Game, type Inputs, isDown, random, relation, trait, position2D } from '../../../src/index.ts'

export { position2D }
export const hitPoints = trait('hitPoints', { hp: 10 })
const enemy = trait('enemy')
const follows = relation('follows', { exclusive: true })

export type G = { spawned: number }
export const worldGame: Game<G> = {
  traits: [position2D, hitPoints, enemy, follows],
  init(_start, world) {
    let last: Entity | undefined
    for (let n = 0; n < 200; n += 1) {
      const made = world.spawn(position2D({ x: n, y: n * 2 }), hitPoints({ hp: 10 + (n % 7) }))
      if (n % 3 === 0) made.add(enemy)
      if (last !== undefined && n % 5 === 0) made.add(follows(last))
      last = made
    }
    return { spawned: 200 }
  },
  update(state, _inputs, simulation) {
    const all = state.world.query(position2D)
    if (isDown(simulation, 'right')) all.updateEach(([p]) => void (p.x += 1))
    if (isDown(simulation, 'jump')) {
      const victim = all[Math.floor(random(simulation) * all.length)]
      victim?.destroy()
      state.world.spawn(position2D({ x: Math.floor(random(simulation) * 100), y: 0 }), enemy)
      state.game.spawned += 1
    }
    return state
  },
}

export const none: Inputs = [{ down: [], sticks: {} }]
export const right: Inputs = [{ down: ['right'], sticks: {} }]
export const jump: Inputs = [{ down: ['right', 'jump'], sticks: {} }]
