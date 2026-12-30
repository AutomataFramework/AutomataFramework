// The townsfolk go about their evening, and stop to talk.
import { sequenceHolds } from '@automataframework/extensions/sequences'
import { deskOf } from './desk.ts'
import { type Play, detective, turn } from './things.ts'
import { position2D } from '@automataframework/core'

export const inScene = ({ game }: Play) => game.sequences.runs.length > 0 && sequenceHolds(game.sequences, 0)
export const talking = ({ game }: Play) => Object.keys(game.talks.open).length > 0

/** The card a conversation began from is named after the person it is with, such as "marla" or "marla-late". */
const partner = ({ game }: Play, name: string) =>
  Object.values(game.talks.open).some(({ card, speaker }) => speaker === name || card.split('-')[0] === name)

export function movePeople(simulation: Play) {
  const { game } = simulation
  const desk = deskOf(simulation)
  const scene = inScene(simulation)
  const before = Object.entries(game.people).map(([name, person]) => ({ name, person, at: { ...person.position2D } }))

  desk.sequencer.update(simulation, simulation.state, game.sequences, () => ({ memory: game.rules }))
  if (!scene)
    for (const { name, file } of desk.minds) {
      if (partner(simulation, name)) continue
      desk.brains.update({ tick: game.time }, game.people[name]!.brain, file, game.rules, name, false)
    }

  const [one] = simulation.query(detective, position2D)
  const seen = one?.get(position2D)
  for (const { name, person, at } of before) {
    const x = person.position2D.x - at.x
    const y = person.position2D.y - at.y
    person.moving = x !== 0 || y !== 0
    if (person.moving) turn(person.facing, x, y)
    else if (seen && partner(simulation, name)) turn(person.facing, seen.x - at.x, seen.y - at.y)
  }
}
