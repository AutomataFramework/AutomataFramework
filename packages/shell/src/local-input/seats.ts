import { type Seat, nextHoldTicks, ticksPerSecond } from '@automataframework/core'

type Device = NonNullable<Seat>
type Place = {
  seat: Seat
  saved: boolean
  previous: Seat
  ready: boolean
  unplugged?: number
  heldFrom?: number
}
type Options = {
  least: number
  most: number
  opening?: Device
  saved?: readonly Seat[]
  playing?: readonly Seat[]
}

export const leaveTime = (1000 * nextHoldTicks) / ticksPerSecond

const touch = (device: Device) => device.keys === undefined && device.pad === undefined && !device.mouse
const matches = (seat: Seat, device: Device) =>
  seat !== null &&
  ((device.mouse && seat.mouse) ||
    (device.pad !== undefined && device.pad === seat.pad) ||
    (device.keys !== undefined && device.keys === seat.keys) ||
    (touch(device) && touch(seat)))
const input = (device: Device): Device => (device.mouse || device.keys === 0 ? { keys: 0, mouse: true } : { ...device })

/** Time is in milliseconds. A tap is a press. For a held button send down, then release, and read during the hold. */
export function createSeats({ least, most, opening, saved, playing }: Options, now: () => number) {
  const paused = playing !== undefined
  const places: Place[] = Array.from({ length: most }, (_, index) => ({
    seat: playing?.[index] ?? null,
    ready: !!playing?.[index],
    saved: !!saved?.[index],
    previous: saved?.[index] ?? null,
  }))
  let deadline: number | undefined
  let hint: { key: 'gameFull' | 'joinOtherWay'; until: number } | undefined
  const active = () => places.filter((place) => place.seat)
  const find = (device: Device) => places.find((place) => matches(place.seat, input(device)))
  function count(time: number) {
    const taken = active()
    if (paused || taken.length < least || taken.some((place) => !place.ready || place.heldFrom !== undefined))
      deadline = undefined
    else deadline ??= time + 3000
  }
  function advance(time: number) {
    for (const place of places) {
      if (place.heldFrom === undefined || time - place.heldFrom < leaveTime) continue
      delete place.heldFrom
      place.seat = null
      place.ready = false
      count(time)
    }
    return deadline !== undefined && time >= deadline
  }
  function press(device: Device, openPlace = false) {
    const time = now()
    if (advance(time)) return
    const seat = input(device)
    const own = find(seat)
    if (own && openPlace && touch(seat)) {
      hint = { key: 'joinOtherWay', until: time + 3000 }
      return
    }
    if (own) {
      if (own.heldFrom !== undefined || paused) return
      own.ready = !own.ready
    } else {
      const empty = places.filter((place) => !place.seat)
      const next =
        empty.find((place) => seat.pad !== undefined && place.unplugged === seat.pad) ??
        empty.find((place) => place.unplugged !== undefined) ??
        empty.find((place) => matches(place.previous, seat)) ??
        empty.find((place) => place.saved) ??
        empty[0]
      if (!next) {
        hint = { key: 'gameFull', until: time + 3000 }
        return
      }
      delete next.unplugged
      next.seat = seat
      next.ready = paused
    }
    count(time)
  }
  function action(place: Place) {
    if (place.heldFrom !== undefined) return 'leaving'
    if (place.seat) return place.ready ? 'ready' : 'readyAsk'
    if (place.unplugged !== undefined) return 'takeOver'
    if (place.saved) return deadline === undefined ? 'take' : 'sitsOut'
    return find({}) ? undefined : 'tapToJoin'
  }
  if (opening) press(opening)
  return {
    press,
    back: (device?: Device) => !device || !find(device),
    down(device: Device, openPlace = false) {
      const time = now()
      if (advance(time)) return
      const place = find(device)
      if (!place || openPlace) return press(device, openPlace)
      place.heldFrom ??= time
      count(time)
    },
    release(device: Device) {
      if (advance(now())) return
      const place = find(device)
      if (place?.heldFrom === undefined) return
      delete place.heldFrom
      press(device)
    },
    unplug(pad: number) {
      const place = find({ pad })
      if (!place) return
      delete place.heldFrom
      place.seat = null
      place.ready = false
      deadline = undefined
      if (paused) place.unplugged = pad
      count(now())
    },
    reconnect(pad: number) {
      if (places.some((place) => place.unplugged === pad)) press({ pad })
    },
    read() {
      const time = now()
      const start = advance(time)
      const missing = places.findIndex((place) => place.unplugged !== undefined)
      const taken = active()
      const tooFew = taken.length < least
      return {
        start,
        count: deadline === undefined ? 0 : Math.max(0, Math.ceil((deadline - time) / 1000)),
        seats: places.map((place) => place.seat && { ...place.seat }),
        places: places.map((place) => ({
          ready: place.ready,
          held: place.heldFrom === undefined ? 0 : (time - place.heldFrom) / leaveTime,
          action: action(place),
        })),
        canTouch: !find({}),
        ready: taken.filter((place) => place.ready).length,
        status: hint && time < hint.until ? hint.key : paused && tooFew ? 'tooFewPlayers' : undefined,
        canResume: paused && !tooFew,
        resumeWithout: paused && !tooFew && missing >= 0 ? missing + 1 : undefined,
      }
    },
  }
}
