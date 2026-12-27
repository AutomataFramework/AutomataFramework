import type { CueSide, Feedback, Heard } from '@automataframework/core'
import mittImport, { type Emitter, type EventType } from 'mitt'

// mitt's types describe a CommonJS default export; its ES module's default is the function itself.
const mitt = mittImport as unknown as <EventMap extends Record<EventType, unknown>>() => Emitter<EventMap>

/** What the shell says happened, with what each carries. */
export type ShellEvents = {
  say: { words: string; kind: 'game' | 'talk' }
  cue: { words: string; side: CueSide | undefined }
  heard: Heard[]
  feedback: Feedback[]
  win: undefined
  lose: undefined
  pause: undefined
  resume: undefined
  /** A player's pad went away in play (0 is player 1). */
  padLost: { player: number }
  /** A save was written to this slot. */
  saved: { slot: string }
  /** The player is now at this place in the flow. */
  screen: { name: string }
  /** A button, a key or the tools asked the flow for this event (`new-game`, `pause`). */
  send: string
  /** Page code asks for a short pop-up message: `word` is a message name. A game's `update` uses core's `popup`. */
  popup: { word: string; player?: number }
}
/** Carries typed events between shell components. */
export type Events = Emitter<ShellEvents>

/**
 * Every game's events also go out here (Observer): `import { events } from '@automataframework/shell'`, then
 * `events.on('win', ...)`. A page has one shell, so one bus for the page is what a game's code listens to.
 */
export const events: Events = mitt<ShellEvents>()

/** One game's own bus (Event Queue between the shell's parts); what it carries also goes to the page's `events`. */
export function createEvents(): Events {
  const own = mitt<ShellEvents>()
  own.on('*', (type, value) => events.emit(type, value as never))
  return own
}

export const hudSignals =
  (bus: Events) =>
  (...names: string[]) =>
    bus.emit(
      'feedback',
      names.map((name) => ({ type: 'hud', name })),
    )
