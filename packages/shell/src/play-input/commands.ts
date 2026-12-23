import {
  type Command,
  type SimulationHost,
  type Inputs,
  type createFeed,
  withRunCommands,
} from '@automataframework/core'
import type { PauseHolders } from '../events/holders.ts'

type Parts = { own: SimulationHost; holders: PauseHolders; place?(): number | undefined }
export function commandFeed(feed: ReturnType<typeof createFeed>, parts: Parts) {
  const queues = new Map<number, Command[]>()
  let watch: ((inputs: Inputs) => void) | undefined
  let wheel: number | undefined
  return {
    ...feed,
    watch(listener: typeof watch) {
      watch = listener
    },
    wheel(player?: number) {
      wheel = player
    },
    enqueue(player: number, command: Command) {
      const queue = queues.get(player) ?? []
      queue.push(structuredClone(command))
      queues.set(player, queue)
    },
    frame(read: () => Inputs) {
      if (!parts.holders.free('debug') && !parts.holders.held.get().includes('menu')) watch?.(read())
    },
    next(real: () => Inputs) {
      let inputs = feed.next(real)
      const place = parts.place?.()
      // Match the room's fallback to the first controller before watching Select or draining commands.
      if (place !== undefined && !inputs[place] && inputs[0]) {
        const first = inputs[0]
        inputs = inputs.slice()
        inputs[place] = first
      }
      const held = !parts.holders.free('debug')
      const picking = wheel
      watch?.(inputs)
      const result = inputs.map((input, player) => {
        const idle = held || !parts.holders.free('debug') || picking === player || wheel === player
        const queue = queues.get(player)
        if (!idle && !queue?.length) return input
        const commands = [
          ...(input.commands ?? []),
          ...(queue?.splice(0, Math.max(0, 4 - (input.commands?.length ?? 0))) ?? []),
        ]
        const resultInput: Inputs[number] = idle ? { down: [], sticks: {} } : Object.assign({}, input)
        if (input.away) resultInput.away = true
        if (commands.length) resultInput.commands = commands
        return resultInput
      })
      return withRunCommands(result, parts.own)
    },
  }
}
