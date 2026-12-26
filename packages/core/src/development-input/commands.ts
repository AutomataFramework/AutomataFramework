import type { Simulation, Subject } from '../engine/types.ts'
import type { Place } from '../view/stage.ts'
import type { Command, Inputs } from '../world/host.ts'
import { findSubject, placeSubject } from '../subjects/find.ts'
import type { directors } from './directors.ts'

export type PlaceSubject = (simulation: Simulation, subject: Subject, place: Place) => void

export function commands(
  simulation: Simulation,
  director: ReturnType<typeof directors>,
  place: PlaceSubject = placeSubject,
) {
  const queue: Command[] = []
  let held: Inputs | null = null
  function action({ name, params = {} }: Command) {
    if (Object.values(params).some((value) => !['string', 'number', 'boolean'].includes(typeof value)))
      throw Error('Give flat command parameters.')
    if (name === 'develop.trigger') {
      const { event, ...data } = params
      const key = typeof event === 'string' && simulation.plan.events.get(event)
      if (!key) throw Error('No declared event named "' + event + '".')
      if (Object.keys(data).length > 7) throw Error('Give at most seven event values.')
      return () => simulation.trigger(key, data)
    }
    if (name === 'develop.startSequence') {
      const { id } = params
      const { runner } = director
      if (!runner || typeof id !== 'string') throw Error('Give a sequence id and install a sequence runner.')
      return () => {
        if (!runner.start(simulation, id)) throw Error('Cannot start sequence "' + id + '".')
      }
    }
    if (name === 'develop.place') {
      const { x, y, z, subject = 'player' } = params
      if (
        typeof subject !== 'string' ||
        typeof x !== 'number' ||
        typeof y !== 'number' ||
        (z !== undefined && typeof z !== 'number')
      )
        throw Error('Give a subject name and coordinates.')
      if (place === placeSubject && !findSubject(simulation, subject))
        throw Error('No subject "' + subject + "\". Add a line such as `player: 'yard.player'` to `defineGame`.")
      return () => place(simulation, subject, z === undefined ? { x, y } : { x, y, z })
    }
    throw Error('Unknown development command.')
  }
  return {
    enqueue(command: Command) {
      if (command.name.startsWith('develop.')) action(command)
      queue.push(command)
    },
    hold(inputs: Inputs | null) {
      if (inputs?.some((input) => input.commands?.length)) throw Error('Send commands with input.command.')
      held = inputs
    },
    take(inputs: Inputs) {
      const next = held ?? inputs
      if (!queue.length) return next
      const [first = { down: [], sticks: {} }, ...rest] = next
      return [{ ...first, commands: [...(first.commands ?? []), ...queue.splice(0)] }, ...rest]
    },
    run(command: Command) {
      action(command)()
    },
  }
}
