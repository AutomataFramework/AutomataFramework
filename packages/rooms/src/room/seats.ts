import type { ServerMessage } from '../transport/protocol.ts'

export type Wire = { send(message: ServerMessage): void; close(): void }
export type Seat = {
  place: number
  token: string
  wire: Wire | undefined
  ready: boolean
  last: number
  at: number
  heard: number
  gone: number | undefined
  hashes: Map<number, string>
  synchronized: boolean
}
export type Clock = { now(): number; dice(): number }

export function claimSeat(
  seats: Seat[],
  wire: Wire,
  most: number,
  playing: boolean,
  { now, dice }: Clock,
  token?: string,
) {
  const held = seats.find((seat) => seat.token === token && !seat.wire)
  if (token && !held) return 'onlineCouldNotReturn' as const
  const place =
    held?.place ??
    Array.from({ length: most }, (_, index) => index).find((index) => !seats.some((seat) => seat.place === index))
  if (place === undefined) return playing ? 'onlineRoomPlaying' : 'onlineRoomFull'
  const seat: Seat = held ?? {
    place,
    token: Array.from({ length: 4 }, () => dice().toString(16).padStart(8, '0')).join(''),
    ready: false,
    last: 0,
    at: 0,
    heard: now(),
    wire,
    gone: undefined,
    hashes: new Map(),
    synchronized: true,
  }
  return { seat, held }
}
