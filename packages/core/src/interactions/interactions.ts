import { Events, sharedCache } from '../engine/keys.ts'
import { planOf } from '../engine/plan.ts'
import type { Simulation, SharedKey } from '../engine/types.ts'
import { gameTick } from '../numbers/timers.ts'
import { clamp } from '../numbers/numbers.ts'
import { hint, nextLit } from '../feedback-requests/hints.ts'
import { subjectDistance } from '../game-actions/near.ts'
import { findSubject } from '../subjects/find.ts'
import { createRuleManager, type RuleManager } from '../rules/manager.ts'
import type { RuleMemory } from '../rules/memory.ts'
import type { Interact } from '../gameplay/schema.ts'
import { visit } from '../gameplay/effectors.ts'
import { sceneTags, type Tags, type Dimension, type Objects } from '../gameplay/volumes.ts'

/** Signals which interaction option a subject chose on a target. */
export const { interacted } = Events
type Option = Interact['options'][number]
type Scene = ReturnType<Tags['read']>
function rules<Subject>(manager: RuleManager<Subject>, memory: RuleMemory, simulation: Simulation, subject?: Subject) {
  const options = { tick: gameTick(simulation), view: simulation, ...(subject !== undefined && { subject }) }
  return {
    allowed: (option: Option, player: number) => manager.test(memory, option.when ?? [], { ...options, player }),
    run: (option: Option, player: number) => manager.run(simulation, memory, option.then, { ...options, player }),
  }
}
const name = 'interactionRules'
/**
 * Connects scene interactions to the rule manager.
 * @param manager - Rules receiving interactions.
 * @param read - Retrieves rule state from a simulation.
 */
export function interactionRules<Subject>(
  manager: RuleManager<Subject>,
  read: (simulation: Simulation) => { memory: RuleMemory; subject: Subject },
) {
  return sharedCache(name, {
    create(simulation) {
      return () => {
        const { memory, subject } = read(simulation)
        return rules(manager, memory, simulation, subject)
      }
    },
  })
}

function choices(simulation: Simulation, scene: Scene, player: number, actions: ReturnType<typeof rules>) {
  const counts: number[] = []
  const list = scene.options.flatMap(({ target, interact }) => {
    const distance = subjectDistance(simulation, 'player', target, player)
    if (distance === undefined || distance > interact.reach) return []
    const at = findSubject(simulation, target)!.place
    const options = interact.options.filter((option) => actions.allowed(option, player))
    if (options.length) counts.push(options.length)
    return options.map((option) => ({ option, target, at }))
  })
  if (!list.length) {
    delete scene.state.choices[player]
    return
  }
  const { input } = simulation
  const choice = (scene.state.choices[player] ??= { lit: 0, held: 0, option: '' })
  choice.lit = nextLit(
    choice.lit % list.length,
    counts,
    input.wasPressed('next', player),
    input.heldTicks('next', player),
  )
  const { option, target } = list[choice.lit]!
  const key = target + ':' + option.id
  if (choice.option !== key || !input.isDown('use', player)) choice.held = 0
  choice.option = key
  if (input.isDown('use', player)) choice.held++
  for (const [index, item] of list.entries()) {
    const lit = index === choice.lit
    hint(simulation, {
      label: item.option.label,
      at: item.at,
      lit,
      ...(lit && option.holdTicks && { hold: clamp(choice.held / option.holdTicks) }),
    })
  }
  if (option.holdTicks ? choice.held !== option.holdTicks : !input.wasPressed('use', player)) return
  const actor = findSubject(simulation, 'player', player)!
  actions.run(option, player)
  simulation.trigger(interacted, { target, option: option.id, subject: actor.entity ?? actor.key, player })
}

/**
 * Builds gameplay behaviour from scene components.
 * @param dimension - Coordinate system of the scene.
 * @param objects - Scene objects with gameplay tags.
 */
export function sceneGameplay(dimension: Dimension, objects: Objects) {
  const gameplay = sceneTags(dimension, objects)
  const fallback = createRuleManager()
  function tick(simulation: Simulation) {
    const scene = gameplay.read(simulation)
    visit(simulation, dimension, scene)
    if (!scene.options.length) return
    const key = planOf(simulation.plan).keys.get(name) as SharedKey<() => ReturnType<typeof rules>> | undefined
    const actions = key
      ? simulation.shared(key)()
      : rules(fallback, (scene.state.memory ??= fallback.createMemory()), simulation)
    for (const { id } of simulation.state.players) choices(simulation, scene, id, actions)
  }
  return { gameplay, tick, key: gameplay.key as SharedKey<unknown> }
}
