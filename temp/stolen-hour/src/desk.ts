// The rules, talks, cutscenes and routines, built once from the content files of a running game.
import { createRuleManager } from '@automataframework/core'
import { type BrainFile, createBrainRunner, registerWalkAction } from '@automataframework/extensions/brains'
import { type GoalsFile, registerGoalActions } from '@automataframework/extensions/goals'
import { type ItemsFile, registerItemActions } from '@automataframework/extensions/items'
import { type FoundFile, registerJournalActions } from '@automataframework/extensions/journal'
import { type MapFile, registerMapActions } from '@automataframework/extensions/maps'
import { type PathsFile, createPathMap, createWalk } from '@automataframework/extensions/paths'
import { type SequenceFile, createSequencer } from '@automataframework/extensions/sequences'
import { type DialogueFile, createTalker } from '@automataframework/extensions/talk'
import { type ShopFile, registerShopActions } from '@automataframework/extensions/trade'
import { type Play, Moments, routines } from './things.ts'
import { lamps, spot } from './town.ts'

const walkSpeed = 0.75
const hurrySpeed = 1.3
const bunTicks = 1500
const cartWait = 12

function buildDesk(first: Play) {
  // A step or a brain action is not told which game it runs in, so the desk remembers the one that asked last.
  let now = first
  const game = () => now.game
  const content = <File>(kind: string, id: string) => first.content<File>(kind, id)
  const rules = createRuleManager<string>()
  const map = createPathMap(content<PathsFile>('paths', 'streets'))
  const satchel = content<ItemsFile>('items', 'satchel')
  const goals = content<GoalsFile>('goals', 'case')
  const clues = content<FoundFile>('found', 'clues')
  const town = content<MapFile>('map', 'quillbrook')

  registerGoalActions(rules, goals)
  registerJournalActions(rules, [clues])
  registerItemActions(rules, satchel)
  registerShopActions(rules, [content<ShopFile>('shop', 'cart')], satchel)
  registerMapActions(rules, [town], () => game())
  rules.onTrigger('item.bun', ({ simulation }) => {
    game().fastUntil = game().time + bunTicks
    simulation.trigger(Moments.munch, {})
  })
  rules.registerAction('case.gather', () => {
    const { people } = game()
    for (const [name, at] of [
      ['marla', 'gate'],
      ['mayor', 'square'],
    ] as const)
      Object.assign(people[name]!, { position2D: spot(at), walk: createWalk() })
  })
  // The page drops a shop that is asked for while a talk is still on the screen, so the cart waits for the talk to go.
  rules.registerAction('case.trade', () => void (game().opening = cartWait))
  rules.registerAction('case.ring', ({ simulation }) => {
    if (game().rungAt) return
    game().rungAt = simulation.state.tick
    simulation.trigger(Moments.chime, { position2D: spot('tower') })
  })

  const talker = createTalker(rules, [content<DialogueFile>('dialogue', 'town')])
  talker.registerActions(() => game().talks)
  const walker = (name: string, speed: number) => {
    const { people, blockers } = game()
    const { walk, position2D } = people[name]!
    return { map, blockers, walk, position2D, speed }
  }
  const sequencer = createSequencer(
    rules,
    ['arrival', 'unmasked'].map((id) => content<SequenceFile>('sequence', id)),
    { talker, talks: () => game().talks, walker: (who) => walker(who, hurrySpeed) },
  )
  sequencer.registerActions(() => game().sequences)

  const brains = createBrainRunner(rules)
  registerWalkAction(brains, (name) => walker(name, walkSpeed))
  brains.registerAction('light', (_name, { lamp }) => {
    const id = String(lamp)
    const post = lamps.find((one) => one.id === id)
    if (post && !game().lamps.includes(id)) {
      game().lamps.push(id)
      now.trigger(Moments.light, { position2D: spot(id) })
    }
    return 'done'
  })
  const minds = routines.map((name) => ({ name, file: content<BrainFile>('brain', name) }))

  return {
    use(simulation: Play) {
      now = simulation
      return this
    },
    rules,
    talker,
    sequencer,
    brains,
    minds,
    goals,
    clues,
    town,
  }
}

const desks = new WeakMap<object, ReturnType<typeof buildDesk>>()
/** A loaded game has no start of its own, so the desk is built the first time anything asks for it. */
export function deskOf(simulation: Play) {
  const key = simulation.content<DialogueFile>('dialogue', 'town')
  let desk = desks.get(key)
  if (!desk) desks.set(key, (desk = buildDesk(simulation)))
  return desk.use(simulation)
}
