import { limits, type ClientMessage, type Relay, type ServerMessage } from '../transport/protocol.ts'
import { claimSeat, type Clock, type Seat, type Wire } from './seats.ts'
import { createSnapshots } from './snapshots.ts'

export const legacyProtocol = 1
export const barrierProtocol = 3
const desyncSplitLimit = 3
const readyCountdownMs = 3000
export const millisecondsPerSecond = 1000

type Start = Extract<ServerMessage, { type: 'start' }>

export function createMatch(
  code: string,
  { least, most, protocol = legacyProtocol }: Extract<ClientMessage, { type: 'make' }>,
  { now, dice }: Clock,
  remove: () => void,
) {
  let seats: Seat[] = []
  let start: Start | undefined
  let countdown: number | undefined
  let count = 0
  let lastActivity = now()
  let belowSince: number | undefined
  let splits = 0
  let splitTick = -1
  const connected = () => seats.filter((seat) => seat.wire)
  let snapshots = createSnapshots(connected, now)
  let frontier = 0
  let resumed = -1
  let hold: { tick: number; place: number; until: number; ready: Set<Seat> } | undefined
  function resume() {
    if (!hold || seats.some((seat) => seat.gone === undefined && !hold!.ready.has(seat))) return
    resumed = hold.tick
    hold = undefined
    for (const seat of connected()) seat.heard = now()
    broadcast({ type: 'resume', tick: resumed })
  }
  function barrier(seat: Seat, message: Extract<ClientMessage, { type: 'hold' | 'ready-at-tick' }>) {
    const { tick } = message
    if (protocol !== barrierProtocol || tick <= resumed || seat.gone !== undefined) return
    if (message.type === 'hold') {
      // Inputs 0 and 1 are the fixed input delay. A hold at t follows confirmed input t-1.
      if (hold || seats.some((other) => other.gone === undefined && tick > Math.max(2, other.last + 1))) return
      hold = { tick, place: seat.place, until: now() + limits.holdMs, ready: new Set() }
      broadcast({ ...message, place: seat.place })
    } else if (hold?.tick === tick) {
      hold.ready.add(seat)
      resume()
    }
  }
  function broadcast(message: ServerMessage, except?: Seat) {
    for (const seat of seats) if (seat !== except) seat.wire?.send(message)
  }
  function lobby() {
    const places = seats.map(({ place, ready, wire }) => ({ place, ready, connected: !!wire }))
    for (const { wire, place, token } of seats) wire?.send({ type: 'room', code, place, token, places, count })
  }
  function updateCountdown() {
    count = seats.length >= least && seats.every((seat) => seat.ready) ? readyCountdownMs / millisecondsPerSecond : 0
    countdown = count ? now() + readyCountdownMs : undefined
    lobby()
  }
  function relay(message: Relay, except?: Seat) {
    if (message.type === 'inputs') frontier = Math.max(frontier, message.from + message.list.length - 1)
    if (message.type === 'back') frontier = Math.max(frontier, message.tick)
    snapshots.add(message)
    broadcast(message, except)
  }
  function end(why: 'onlineTooFew' | 'onlineCannotKeep') {
    broadcast({ type: 'ended', why })
    start = undefined
    hold = undefined
    resumed = -1
    snapshots = createSnapshots(connected, now)
    seats = connected()
    belowSince = undefined
    for (const seat of seats) {
      seat.ready = false
      seat.synchronized = true
    }
    updateCountdown()
  }
  function gone(seat: Seat, time: number) {
    if (seat.gone !== undefined) return
    seat.gone = time
    const from = seat.last + 1
    const to = Math.max(from, frontier)
    // Fill missing inputs through the latest relayed tick before removing this player.
    relay({ type: 'idle', place: seat.place, from, to })
    relay({ type: 'gone', place: seat.place, tick: to + 1 })
    for (const other of seats) if (other !== seat && other.wire) other.heard = Math.max(other.heard, time)
    resume()
    if (seats.filter((other) => other.gone === undefined).length < least) belowSince ??= time
  }
  function leave(wire: Wire, voluntary = false) {
    const seat = seats.find((other) => other.wire === wire)
    if (!seat) return
    seat.wire = undefined
    if (hold) {
      hold.ready.delete(seat)
      seat.heard = now()
    }
    snapshots.forget(seat)
    if (!connected().length) return remove()
    if (start && voluntary) gone(seat, now())
    if (!start || voluntary) seats = seats.filter((other) => other !== seat)
    if (!start) return updateCountdown()
    snapshots.capture()
    lobby()
  }
  function join(wire: Wire, version: number, token?: string) {
    if (version !== protocol) return 'onlineWrongVersion'
    const claim = claimSeat(seats, wire, most, !!start, { now, dice }, token)
    if (typeof claim === 'string') return claim
    const { seat, held } = claim
    if (!held) seats = [...seats, seat].toSorted((first, second) => first.place - second.place)
    seat.wire = wire
    seat.heard = lastActivity = now()
    if (!start) return updateCountdown()
    lobby()
    wire.send(start)
    if (!held || seat.gone !== undefined) {
      seat.gone = undefined
      seat.last = Math.max(frontier, seat.last) + 2
      seat.at = frontier
      seat.hashes.clear()
      relay({ type: 'back', place: seat.place, tick: seat.last + 1 })
    }
    if (connected().length >= least) belowSince = undefined
    seat.synchronized = false
    snapshots.request(seat)
  }
  function receive(wire: Wire, message: ClientMessage) {
    const seat = seats.find((other) => other.wire === wire)
    if (!seat) return
    if (!start) {
      if (message.type === 'ready') {
        seat.ready = !seat.ready
        updateCountdown()
      }
      return
    }
    if (!seat.synchronized) return
    if (message.type === 'hold' || message.type === 'ready-at-tick') return barrier(seat, message)
    if (message.type === 'inputs') {
      const last = message.from + message.list.length - 1
      if (
        (protocol === barrierProtocol && message.from > Math.max(2, seat.last + 1)) ||
        message.from <= seat.last ||
        last > seat.last + limits.ticks ||
        message.at < seat.at ||
        message.at > seat.at + limits.ticks
      )
        return
      seat.last = last
      seat.at = message.at
      seat.heard = lastActivity = now()
      relay({ ...message, place: seat.place }, seat)
    } else if (message.type === 'hash') {
      const { tick, hash } = message
      if (
        tick <= splitTick ||
        tick > seat.last + limits.ticks ||
        tick < seat.last - limits.ticks ||
        seat.hashes.has(tick)
      )
        return
      for (const old of seat.hashes.keys()) if (old < seat.last - limits.ticks) seat.hashes.delete(old)
      seat.hashes.set(tick, hash)
      const different = connected().find((other) => other.hashes.has(tick) && other.hashes.get(tick) !== hash)
      if (!different) return
      splitTick = tick
      if (++splits === desyncSplitLimit) return end('onlineCannotKeep')
      broadcast({ type: 'split', tick, hashes: [different.hashes.get(tick)!, hash] })
      snapshots.request()
    } else if (message.type === 'memento') snapshots.restore(seat, message.memento, resumed, hold)
  }
  function update() {
    const time = now()
    if (time - lastActivity >= limits.emptyMs) {
      remove()
      const closing = seats
      seats = []
      for (const seat of closing) seat.wire?.close()
      return
    }
    if (countdown !== undefined) {
      const remaining = Math.max(0, Math.ceil((countdown - time) / millisecondsPerSecond))
      if (remaining === count) return
      count = remaining
      lobby()
      if (count) return
      countdown = undefined
      frontier = 0
      splits = 0
      splitTick = -1
      for (const seat of seats) {
        seat.last = seat.at = 0
        seat.heard = time
        seat.hashes.clear()
      }
      start = { type: 'start', seed: dice(), here: seats.map((seat) => seat.place), most }
      broadcast(start)
    }
    if (!start) return
    for (const seat of seats) {
      const due = hold && seat.wire ? (hold.ready.has(seat) ? Infinity : hold.until) : seat.heard + limits.quietMs
      if (seat.gone === undefined && time >= due) {
        // A player at the rollback limit cannot send again until the slower player advances or leaves.
        if (!hold && seat.wire && seats.some((other) => other.gone === undefined && other.last < seat.last)) continue
        const wire = seat.wire
        seat.wire = undefined
        snapshots.forget(seat)
        gone(seat, due)
        wire?.close()
        lobby()
      }
      if (seat.gone !== undefined && time - seat.gone >= limits.holdMs) {
        seats = seats.filter((other) => other !== seat)
        lobby()
      }
    }
    if (!connected().length) return remove()
    if (belowSince !== undefined && time - belowSince >= limits.holdMs) return end('onlineTooFew')
    snapshots.capture()
  }
  return { join, leave, receive, update }
}
