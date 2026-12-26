import type { SimulationHost } from '@automataframework/core'
import { createSettings } from '../settings/settings.ts'
import { followMotion } from '../devices/motion.ts'
import type { Screen } from '../formats/screen-schemas.ts'
import type { Dialog, ModalLevel } from '../dialogs/modals.ts'

export function startSettings(own: SimulationHost, ...args: Parameters<typeof createSettings>) {
  const settings = createSettings(...args)
  followMotion(settings, own)
  return settings
}

/** One start-up step (Chain of Responsibility): it runs when it is needed, else the next one goes. */
export type Step = { needed(): boolean; run(): Promise<void> }

type Mark = 'languagePicked' | 'flashSeen' | 'gpuNoted'
type Marks = { get(name: Mark): boolean; set(name: Mark, value: boolean): void }

/** Runs the steps in order, one at a time, each only when it is needed. */
export async function runSteps(steps: Step[]): Promise<void> {
  for (const step of steps) {
    // oxlint-disable-next-line no-await-in-loop -- one question at a time, in order
    if (step.needed()) await step.run()
  }
}

/** On a phone held upright, "Turn your phone sideways" comes first: the next step waits until it is answered. */
export function waitSideways(asking: { get(): boolean; subscribe(listener: (on: boolean) => void): () => void }): Step {
  return {
    needed: () => asking.get(),
    run: () =>
      new Promise((done) => {
        const stop = asking.subscribe((on) => {
          if (on) return
          queueMicrotask(() => stop())
          done()
        })
      }),
  }
}

/** The shell's own "Pick your language" screen: the languages, each in its own words, and Go on. */
export const pickLanguage: Screen = {
  format: 2,
  id: 'pick-language',
  kind: 'screen',
  title: 'pickLanguage',
  items: [
    { type: 'list', id: 'languages', from: 'languages' },
    { type: 'button', id: 'go-on', label: 'goOn', does: 'language-picked', main: true },
  ],
}

/** On a first visit to a game with more than one language, asks which one first. The device's own is picked already. */
export function askLanguage(parts: {
  languages: string[]
  settings: Marks
  show(screen: Screen): void
  /** Resolves when the player presses Go on. */
  picked(): Promise<void>
}): Step {
  return {
    needed: () => parts.languages.length > 1 && !parts.settings.get('languagePicked'),
    async run() {
      parts.show(pickLanguage)
      await parts.picked()
      parts.settings.set('languagePicked', true)
    },
  }
}

export const flashingWarning: Dialog = {
  title: 'flashingTitle',
  body: 'flashingBody',
  buttons: [{ id: 'ok', label: 'flashingOk', main: true }],
  safe: 'ok',
  full: true,
}

/** Before the first screen, once per device: the flashing-lights warning, unless the game turns it off. */
export function askFlashing(parts: { on: boolean; settings: Marks; ask(dialog: Dialog): Promise<string> }): Step {
  return {
    needed: () => parts.on && !parts.settings.get('flashSeen'),
    async run() {
      await parts.ask(flashingWarning)
      parts.settings.set('flashSeen', true)
    },
  }
}

/**
 * Last, once per device: "This game may run slowly on this device", a full-screen page closed by OK, when it draws
 * without a graphics card. A player cannot change that, so it is said once, and remembered only once it is closed.
 */
export function tellSlowDevice(parts: {
  on: boolean
  settings: Marks
  slow(): boolean
  ask(dialog: Dialog, level: ModalLevel): Promise<string>
}): Step {
  return {
    needed: () => parts.on && !parts.settings.get('gpuNoted') && parts.slow(),
    async run() {
      const ok = { id: 'ok', label: 'ok', main: true }
      await parts.ask({ title: 'mayRunSlowly', buttons: [ok], safe: 'ok', full: true }, 'notice')
      parts.settings.set('gpuNoted', true)
    },
  }
}

type Row = Screen['items'][number]
/** One of the game's screens (inside a drop-down too) has a row that `wanted` says yes to. */
export const lists = (screens: Iterable<Screen>, wanted: (item: Row) => boolean): boolean => {
  const inside = (items: Row[]): boolean =>
    items.some((item) => wanted(item) || ('items' in item && inside(item.items)))
  return [...screens].some((screen) => inside(screen.items))
}
