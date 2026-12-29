import { limits, type ClientMessage } from '../transport/protocol.ts'
import { createHistory } from './history.ts'
import type { Seat } from './seats.ts'

type Memento = Extract<ClientMessage, { type: 'memento' }>['memento']

export function createSnapshots(connected: () => Seat[], now: () => number) {
  const history = createHistory()
  const waiting = new Set<Seat>()
  let keeper: Seat | undefined
  function capture() {
    if (waiting.size && keeper?.wire) return
    const source = waiting.size ? connected().find((seat) => seat.synchronized) : undefined
    // A replacement keeper may itself have been waiting after a split.
    if (source) waiting.delete(source)
    keeper = waiting.size ? source : undefined
    keeper?.wire?.send({ type: 'capture' })
  }
  function forget(seat: Seat) {
    waiting.delete(seat)
    if (keeper === seat) keeper = undefined
  }
  function request(seat?: Seat) {
    if (seat) waiting.add(seat)
    else for (const other of connected()) if (other !== keeper) waiting.add(other)
    capture()
  }
  function restore(seat: Seat, memento: Memento, resumed: number, hold?: { tick: number; place: number }) {
    if (seat !== keeper) return
    if (memento.tick > seat.last + limits.ticks) return
    const inputs = history.from(memento.tick)
    for (const other of waiting) {
      other.heard = now()
      other.synchronized = true
      other.wire?.send({ type: 'resync', memento, inputs })
      if (resumed >= 0) other.wire?.send({ type: 'resume', tick: resumed })
      if (hold) other.wire?.send({ type: 'hold', reason: 'load', place: hold.place, tick: hold.tick })
    }
    seat.heard = now()
    waiting.clear()
    keeper = undefined
  }
  return { add: history.add, forget, capture, request, restore }
}
