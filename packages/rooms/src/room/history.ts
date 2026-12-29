import { limits, type Relay } from '../transport/protocol.ts'

function lastTick(message: Relay) {
  if (message.type === 'inputs') return message.from + message.list.length - 1
  return message.type === 'idle' ? message.to : message.tick
}

function since(message: Relay, tick: number): Relay {
  if (message.type === 'inputs' && message.from < tick) {
    return { ...message, from: tick, list: message.list.slice(tick - message.from) }
  }
  if (message.type === 'idle') return { ...message, from: Math.max(tick, message.from) }
  return message
}

/** Keep wire order across places. Trimming a batch must not mutate a message still in transit. */
export function createHistory() {
  type Entry = { message: Relay }
  const history = new Set<Entry>()
  const byPlace = new Map<number, Entry[]>()
  function add(message: Relay) {
    const entries = byPlace.get(message.place) ?? []
    const entry = { message }
    entries.push(entry)
    byPlace.set(message.place, entries)
    history.add(entry)
    const first = lastTick(message) - limits.ticks + 1
    while (entries[0] && lastTick(entries[0].message) < first) history.delete(entries.shift()!)
    const oldest = entries[0]
    if (oldest) oldest.message = since(oldest.message, first)
  }
  function from(tick: number) {
    const messages: Relay[] = []
    for (const { message } of history) if (lastTick(message) >= tick) messages.push(since(message, tick))
    return messages
  }
  return { add, from }
}
