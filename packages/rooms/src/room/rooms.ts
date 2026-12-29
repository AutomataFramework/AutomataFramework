import { alphabet, clientMessage, limits } from '../transport/protocol.ts'
import { barrierProtocol, createMatch, legacyProtocol, millisecondsPerSecond } from './state.ts'
import type { Clock, Wire } from './seats.ts'

/**
 * Dice supply unsigned 32-bit integers. Connections keep their own limits even between rooms.
 * @param clock - Clock used for room timing.
 */
export function createRooms(clock: Clock) {
  const rooms = new Map<string, ReturnType<typeof createMatch>>()
  const connections = new Set<Wire>()
  function connect(wire: Wire) {
    if (connections.size >= limits.connections) {
      wire.close()
      return
    }
    connections.add(wire)
    const peer: Wire = {
      send: (message) => wire.send(message),
      close: () => {
        disconnect()
        wire.close()
      },
    }
    let room: ReturnType<typeof createMatch> | undefined
    let second = 0
    let messages = 0
    let over = 0
    let wrong: number[] = []
    function disconnect() {
      connections.delete(wire)
      room?.leave(peer)
      room = undefined
    }
    function receive(raw: unknown) {
      if (!connections.has(wire)) return
      const time = clock.now()
      const current = Math.floor(time / millisecondsPerSecond)
      if (current !== second) {
        if (current !== second + 1 || messages <= limits.perSecond) over = 0
        second = current
        messages = 0
      }
      if (++messages > limits.perSecond) {
        if (messages === limits.perSecond + 1 && ++over >= limits.overSeconds) peer.close()
        return
      }
      const message = clientMessage.safeParse(raw).data
      if (!message) return
      if (message.type === 'leave') {
        room?.leave(peer, true)
        room = undefined
      } else if (room) room.receive(peer, message)
      else if (message.type === 'make') {
        const version = message.protocol ?? legacyProtocol
        if (version !== legacyProtocol && version !== barrierProtocol)
          return wire.send({ type: 'refused', why: 'onlineWrongVersion' })
        let code = Array.from({ length: 4 }, () => alphabet[clock.dice() % alphabet.length]).join('')
        // A deterministic test die can repeat forever. Probe the remaining codes on collision.
        let offset = 0
        const prefix = code.slice(0, 2)
        while (rooms.has(code)) {
          code =
            prefix + alphabet.charAt(Math.floor(offset / alphabet.length)) + alphabet.charAt(offset % alphabet.length)
          offset++
        }
        room = createMatch(code, message, clock, () => rooms.delete(code))
        rooms.set(code, room)
        room.join(peer, version)
      } else if (message.type === 'join') {
        wrong = wrong.filter((at) => time - at < limits.holdMs)
        if (wrong.length >= limits.wrongCodes) return wire.send({ type: 'refused', why: 'onlineTooManyTries' })
        const target = rooms.get(message.code)
        if (!target) {
          wrong.push(time)
          return wire.send({ type: 'refused', why: 'onlineNoRoom' })
        }
        const why = target.join(peer, message.protocol ?? legacyProtocol, message.token)
        if (why) wire.send({ type: 'refused', why })
        else room = target
      }
    }
    return { receive, disconnect }
  }
  return {
    connect,
    update: () => {
      for (const room of rooms.values()) room.update()
    },
  }
}
