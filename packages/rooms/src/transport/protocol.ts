import { z } from 'zod'

/** Lists characters allowed in room codes. */
export const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
/** Bounds room capacity, message size and request rates. */
export const limits = {
  places: 4,
  connections: 64,
  actions: 16,
  ticks: 600,
  bytes: 256 * 1024,
  perSecond: 120,
  overSeconds: 3,
  wrongCodes: 5,
  quietMs: 3000,
  holdMs: 60_000,
  emptyMs: 600_000,
} as const

const tick = z.int().nonnegative()
const place = tick.max(limits.places - 1)
const size = z.int().min(1).max(limits.places)
const code = z.string().regex(new RegExp('^[' + alphabet + ']{4}$'))
const token = z.string().min(1).max(64)
const action = z.string().regex(/^[a-z][a-z0-9-]*$/)
const axis = z.number().min(-1).max(1)
const value = z.union([z.string().max(64), z.number(), z.boolean()])
const params = z.record(z.string(), value).refine((values) => Object.keys(values).length <= 8)
const command = z.strictObject({
  name: z.string().min(1).max(48),
  params: params.exactOptional(),
})
const actions = z.strictObject({
  turned: z.literal(true).exactOptional(),
  commands: z.array(command).max(4).exactOptional(),
  down: z.array(action).max(limits.actions),
  sticks: z.record(action, z.tuple([axis, axis])),
  early: z.record(action, tick).exactOptional(),
})
// Presence belongs to the relay. Only a saved frame can include away players.
/** Validates player actions with an optional absence marker for saved frames. */
export const playerInput = actions.extend({ away: z.literal(true).exactOptional() })
/** Carries a player's actions and absence status. */
export type PlayerInput = z.infer<typeof playerInput>
const memento = z
  .strictObject({
    tick,
    state: z.looseObject({ tick }),
    now: z.array(playerInput).max(limits.places),
    seen: z.array(playerInput).max(limits.places).exactOptional(),
    masked: z.array(actions.shape.down).max(limits.places).exactOptional(),
    frozenPresses: z.array(z.array(action)).max(limits.places),
    frozenCommands: z.array(z.strictObject({ player: place, command })),
    loaded: z.literal(true).exactOptional(),
    presses: z.array(z.record(action, z.strictObject({ age: tick, taken: z.boolean() }))).max(limits.places),
  })
  .refine((saved) => {
    try {
      return new TextEncoder().encode(JSON.stringify(saved)).length <= limits.bytes
    } catch {
      return false
    }
  })
const inputs = z.strictObject({
  type: z.literal('inputs'),
  from: tick,
  list: z.array(actions).min(1).max(limits.ticks),
  at: tick,
})
const protocol = z.int().exactOptional()
const hold = z.strictObject({ type: z.literal('hold'), tick, reason: z.literal('load') })
/** Validates messages sent to the room server. */
export const clientMessage = z.discriminatedUnion('type', [
  z
    .strictObject({ type: z.literal('make'), protocol, least: size, most: size })
    .refine(({ least, most }) => least <= most),
  z.strictObject({ type: z.literal('join'), protocol, code, token: token.exactOptional() }),
  z.strictObject({ type: z.literal('ready') }),
  inputs,
  hold,
  z.strictObject({ type: z.literal('ready-at-tick'), tick }),
  z.strictObject({ type: z.literal('hash'), tick, hash: z.string().min(1).max(128) }),
  z.strictObject({ type: z.literal('memento'), memento }),
  z.strictObject({ type: z.literal('leave') }),
])
const relay = z.discriminatedUnion('type', [
  inputs.extend({ place }),
  z.strictObject({ type: z.literal('idle'), place, from: tick, to: tick }),
  z.strictObject({ type: z.literal('gone'), place, tick }),
  z.strictObject({ type: z.literal('back'), place, tick }),
])
const seat = z.strictObject({ place, ready: z.boolean(), connected: z.boolean() })
/** Validates messages sent to room clients. */
export const serverMessage = z.discriminatedUnion('type', [
  z.strictObject({
    type: z.literal('refused'),
    why: z.enum([
      'onlineNoRoom',
      'onlineTooManyTries',
      'onlineRoomFull',
      'onlineRoomPlaying',
      'onlineCouldNotReturn',
      'onlineWrongVersion',
    ]),
  }),
  z.strictObject({
    type: z.literal('room'),
    code,
    place,
    token,
    places: z.array(seat).max(limits.places),
    count: tick.max(3),
  }),
  z.strictObject({ type: z.literal('start'), seed: tick, here: z.array(place).max(limits.places), most: size }),
  relay,
  hold.extend({ place }),
  z.strictObject({ type: z.literal('resume'), tick }),
  z.strictObject({
    type: z.literal('split'),
    tick,
    hashes: z.tuple([z.string().max(128), z.string().max(128)]).exactOptional(),
  }),
  z.strictObject({ type: z.literal('capture') }),
  z.strictObject({ type: z.literal('resync'), memento, inputs: z.array(relay) }),
  z.strictObject({ type: z.literal('ended'), why: z.enum(['onlineCannotKeep', 'onlineTooFew']) }),
])
/** Describes a request from a room client. */
export type ClientMessage = z.infer<typeof clientMessage>
/** Describes a message from the room server. */
export type ServerMessage = z.infer<typeof serverMessage>
/** Carries data forwarded between room participants. */
export type Relay = z.infer<typeof relay>
/** Sends room requests and closes the connection. */
export type RoomPort = { send(message: ClientMessage): void; close(): void }
/** Receives server messages and connection closure notifications. */
export type RoomListener = { receive(message: ServerMessage): void; closed(): void }

export function createRoomPort(
  listener: RoomListener,
  rawSend: (message: ClientMessage) => void,
  rawClose: () => void,
) {
  let closed = false
  function close() {
    if (closed) return
    closed = true
    rawClose()
  }
  function failed() {
    if (closed) return
    close()
    listener.closed()
  }
  function receive(raw: unknown) {
    if (closed) return
    const parsed = serverMessage.safeParse(raw)
    if (!parsed.success) return failed()
    listener.receive(parsed.data)
  }
  const port: RoomPort = {
    send(message) {
      if (!closed) rawSend(message)
    },
    close,
  }
  return { port, receive, failed }
}
