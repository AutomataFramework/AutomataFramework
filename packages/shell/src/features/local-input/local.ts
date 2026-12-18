import type { Action, Bindings, Seat } from '@automataframework/core'
import { atom } from 'nanostores'
import { resetAction } from '../remap/remap.ts'
import { createSeats } from '../seats/seats.ts'

type Device = NonNullable<Seat>
type Board = ReturnType<typeof createSeats>
export type Local = ReturnType<typeof localInput>
export function deviceName(device: Device, word: (name: string, args?: Record<string, unknown>) => string) {
  if (device.pad !== undefined) return word('padN', { n: device.pad + 1 })
  return device.keys === undefined ? word('deviceTouch') : word('keysN', { n: device.keys + 1 })
}

/** Keep one array for the input reader. Publish snapshots only when a sitting changes. */
export function localInput(
  bounds: { least: number; most: number },
  actions: Action[],
  bindings: Bindings[],
  pads: () => (Gamepad | null)[],
  now: () => number,
) {
  const seats: Seat[] = Array.from({ length: bounds.most }, () => null)
  const playing = atom<Seat[]>([])
  const selected = atom(0)
  const pending = atom<{ index: number; seat: Device } | undefined>()
  const board = atom<Board | undefined>()
  const button = actions.find((one) => one.kind === 'button')?.id
  const joinKeys = () => bindings.map((one) => button && one.keys[button]?.[0])
  let lastInput: Device | undefined
  let inPlay = false
  let solo: number | undefined
  let opening: Device = { keys: 0 }
  type PadState = { buttons: boolean[]; sticks: number[] }
  let previous = new Map<number, PadState>()
  let back = false
  let resume = false
  let paused = false
  let slot: string | undefined
  function activePlayer(current: Seat[]) {
    const last = current.findIndex((one) => one && one.pad === lastInput?.pad && one.keys === lastInput?.keys)
    return last >= 0 ? last : current.findIndex(Boolean)
  }
  function use(device: Device) {
    opening = device
    if (board.get()) {
      lastInput = device
      return
    }
    if (!inPlay) return
    const index = seats.findIndex((one) => one && one.keys === device.keys && one.pad === device.pad)
    if (index >= 0) selected.set(index)
  }
  function key(event: KeyboardEvent) {
    const index = bindings.findIndex((one) => Object.values(one.keys).some((keys) => keys.includes(event.code)))
    const keys = Math.max(index, 0)
    const current = board.get()
    if (!current) {
      if (event.type === 'keydown' && (!inPlay || index >= 0)) use({ keys })
      return
    }
    if (event.key === 'Escape' && !current.back({ keys: 0 })) {
      event.preventDefault()
      event.stopImmediatePropagation()
      return
    }
    if (joinKeys()[keys] !== event.code) return
    event.preventDefault()
    event.stopImmediatePropagation()
    if (event.repeat) return
    if (event.type === 'keydown') {
      lastInput = { keys }
      current.down({ keys })
    } else current.release({ keys })
  }
  window.addEventListener('keydown', key, true)
  window.addEventListener('keyup', key, true)
  window.addEventListener('pointerdown', (event) => use(event.pointerType === 'mouse' ? { keys: 0 } : {}), true)
  function poll() {
    const current = board.get()
    const next = new Map<number, PadState>()
    back = resume = false
    for (const pad of pads()) {
      if (!pad?.connected) continue
      const before = previous.get(pad.index)
      const buttons = pad.buttons.map((one) => one.pressed)
      const sticks = pad.axes.map((value) => (Math.abs(value) > 0.5 ? Math.sign(value) : 0))
      next.set(pad.index, { buttons, sticks })
      const device = { pad: pad.index }
      if (!before) current?.reconnect(pad.index)
      const fresh = (index: number) => !!buttons[index] && !before?.buttons[index]
      if (fresh(0)) current?.down(device)
      if (!buttons[0] && before?.buttons[0]) current?.release(device)
      if (fresh(1) && current?.back(device)) back = true
      if (fresh(9)) resume = true
      if (
        buttons.some((_, index) => fresh(index)) ||
        sticks.some((value, index) => value && value !== before?.sticks[index])
      )
        use(device)
    }
    for (const index of previous.keys()) if (!next.has(index)) current?.unplug(index)
    previous = next
    return current
  }
  return {
    alone(place = 0) {
      solo = place
      seats.fill(null)
      seats[place] = {
        keys: 0,
        mouse: true,
        ...(opening.pad !== undefined || previous.has(0) ? { pad: opening.pad ?? 0 } : {}),
      }
      selected.set(place)
      playing.set([...seats])
    },
    setPlaying(value: boolean) {
      inPlay = value
    },
    seats,
    playing,
    selected,
    board,
    pending,
    preview(current: Seat[]) {
      const index = activePlayer(current)
      const seat = current[index]
      const before = pending.get()
      if (before?.index !== index || before?.seat.keys !== seat?.keys || before?.seat.pad !== seat?.pad)
        pending.set(seat ? { index, seat } : undefined)
    },
    joinKeys,
    actions,
    bindings,
    poll,
    get back() {
      return back
    },
    get resume() {
      return resume
    },
    ...bounds,
    get paused() {
      return paused
    },
    get slot() {
      return slot
    },
    missing: () => seats.some((one) => one?.keys === undefined && one?.pad !== undefined && !previous.has(one.pad)),
    // Key sets and gamepads can share a settings index while belonging to different people.
    reset(all: Bindings[], defaults: Bindings[], action?: string) {
      const player = selected.get()
      const seat = seats[player]
      if (!seat) return action ? resetAction(all, 0, action, defaults) : defaults
      const index = seat.keys ?? player
      const source = (action ? resetAction(all, index, action, defaults) : defaults)[index]
      const target = all[index]
      if (!source || !target) return all
      const next = all.slice()
      next[index] =
        seat.pad !== undefined
          ? { ...target, pad: source.pad }
          : { ...target, keys: source.keys, ...(seat.mouse ? { mouse: source.mouse ?? {} } : {}) }
      return next
    },
    keySet: () => seats[selected.get()]?.keys ?? 0,
    touch: () => solo ?? seats.findIndex((one) => one && one.pad === undefined && one.keys === undefined),
    open(mode: 'new' | 'players' | 'load', save?: string, saved?: Seat[]) {
      lastInput = opening
      paused = mode === 'players'
      slot = save
      const current = createSeats(
        { ...bounds, ...(paused ? { playing: seats } : mode === 'load' ? { saved: saved ?? [] } : { opening }) },
        now,
      )
      if (paused)
        for (const seat of seats) if (seat?.pad !== undefined && !previous.has(seat.pad)) current.unplug(seat.pad)
      board.set(current)
    },
    close(commit: boolean) {
      const state = board.get()?.read()
      if (commit && state) {
        solo = undefined
        seats.splice(0, seats.length, ...state.seats)
        playing.set(state.seats)
        selected.set(activePlayer(seats))
      }
      pending.set(undefined)
      board.set(undefined)
    },
  }
}
