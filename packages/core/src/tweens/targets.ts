import type { Entity, Schema, Trait } from 'koota'
import { planOf } from '../engine/plan.ts'
import { recipeOf } from '../shared/stores.ts'
import { writeStore } from '../shared/write.ts'
import type { Simulation } from '../engine/types.ts'
import type { TweenTarget } from '../numbers/tween-items.ts'
import { traitOf } from '../world/traits.ts'

type Fields = Record<string, unknown>
type Slot = { fields: Fields; name: string; written(value: number): void }

const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null

/** Two targets with one key move the same number. */
export const targetKey = (target: TweenTarget) =>
  JSON.stringify('game' in target ? target.game : [target.entity, target.trait, target.field])

export const targetName = (target: TweenTarget) =>
  'game' in target ? target.game.join('.') : `${target.trait}.${target.field}`

function gameSlot(simulation: Simulation, path: readonly string[]): Slot | undefined {
  const key = planOf(simulation.plan).keys.get(path[0] ?? '')
  const recipe = key && 'scope' in key ? recipeOf(key) : undefined
  if (recipe?.kind === 'computed') throw Error('Cannot tween a computed store "' + path[0] + '".')
  let fields: unknown = simulation.game
  for (const part of path.slice(0, -1)) {
    if (!isObject(fields) || !Object.hasOwn(fields, part)) return undefined
    fields = fields[part]
  }
  const name = path.at(-1) ?? ''
  if (!isObject(fields)) return undefined
  const target = fields
  return {
    fields,
    name,
    written(value) {
      if (recipe && key && 'scope' in key) writeStore(simulation, key, recipe.kind, path.slice(1), value)
      else target[name] = value
    },
  }
}

function entitySlot(simulation: Simulation, target: Extract<TweenTarget, { entity: number }>): Slot | undefined {
  const listed = simulation.plan.traits.get(target.trait)
  const entity = target.entity as Entity
  if (!listed || !simulation.entities.has(entity)) return undefined
  const trait = traitOf(listed) as Trait<Schema>
  const fields: unknown = entity.get(trait)
  if (!isObject(fields)) return undefined
  // Koota hands out a copy of plain fields, so the change must go back.
  return {
    fields,
    name: target.field,
    written(value) {
      fields[target.field] = value
      entity.set(trait, fields as never)
    },
  }
}

/** Undefined when the number is not there, such as when its entity is gone. */
export function slotOf(simulation: Simulation, target: TweenTarget): Slot | undefined {
  const slot = 'game' in target ? gameSlot(simulation, target.game) : entitySlot(simulation, target)
  return slot && Object.hasOwn(slot.fields, slot.name) && typeof slot.fields[slot.name] === 'number' ? slot : undefined
}
