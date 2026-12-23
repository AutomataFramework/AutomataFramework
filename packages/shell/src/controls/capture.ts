import type { Action, Bindings } from '@automataframework/core'
import { atom } from 'nanostores'
import {
  type Report,
  addKey,
  bindKey,
  bindMouse,
  bindPad,
  bindReport,
  createStickWatch,
  mouseInput,
  resetAction,
} from '../remap/remap.ts'

type BindingsSetting = {
  get(name: 'bindings'): Bindings[]
  set(name: 'bindings', value: Bindings[]): void
  defaultBindings(): Bindings[]
}

/** The pad's Start and B: Start pauses, so no action may take it; B leaves a waiting action as it was. */
const startButton = 9
const backButton = 1

/**
 * "Press a key…": the action waiting for its new key, pad button or mouse input, and the place its key goes (a place
 * past its last key adds one). While one waits, the next key is its key (Escape leaves it as it was, Tab is refused in
 * words and it keeps waiting), the next pad button is its button (B leaves it, Start is refused), a firm stick push
 * from rest is its stick way, and the next mouse click or scroll is its click or scroll (Command: the action stays the
 * same, only what gives it changes). `status` says what the last change did, for the Controls screen's line. `axes`
 * reads the pad's sticks each frame.
 */
export function createCapture(
  settings: BindingsSetting,
  actions: Action[],
  ignore: (event: Event) => boolean = () => false,
  axes: () => readonly number[] = () => [],
  local?: import('../local-input/local.ts').Local,
) {
  const capturing = atom<string | null>(null)
  const place = atom(0)
  const status = atom<Report | null>(null)
  const stickWatch = createStickWatch()
  capturing.listen((action) => action !== null && stickWatch.begin())
  const game = (): { actions: Action[]; defaults: Bindings[] } => ({ actions, defaults: settings.defaultBindings() })
  /** Ends the wait with what it did. */
  const done = (report: Report): void => {
    status.set(report)
    capturing.set(null)
  }
  /** Gives the waiting action a pad input (a button or a stick way), swapped with any action that had it. */
  const takePad = (action: string, input: string): void => {
    const all = settings.get('bindings')
    const report = bindReport(all[local?.selected.get() ?? 0]?.pad ?? {}, action, input)
    settings.set('bindings', bindPad(all, local?.selected.get() ?? 0, action, input))
    done(report)
  }
  window.addEventListener(
    'keydown',
    (event) => {
      const action = capturing.get()
      // A key on the controls banner is not the action's new key, and leaves it waiting.
      if (action === null || ignore(event)) return
      event.preventDefault()
      event.stopPropagation()
      if (event.code === 'Escape') return done({ word: 'leftAsItWas' })
      if (local?.seats[local.selected.get()]?.pad !== undefined) return
      if (event.code === 'Tab') return status.set({ word: 'tabRefused' })
      const all = settings.get('bindings')
      const index = local?.keySet() ?? 0
      const other = local?.seats.findIndex(
        (seat) =>
          seat?.keys !== undefined &&
          seat.keys !== index &&
          Object.values(all[seat.keys]?.keys ?? {}).some((keys) => keys.includes(event.code)),
      )
      if (other !== undefined && other >= 0) return done({ word: 'keyIsPlayers', player: other })
      const at = place.get()
      if (at >= (all[index]?.keys[action]?.length ?? 0)) {
        const added = addKey(all, index, action, event.code, game())
        settings.set('bindings', added.bindings)
        return done(added.report)
      }
      const report = bindReport(all[index]?.keys ?? {}, action, event.code)
      settings.set('bindings', bindKey(all, index, action, event.code, game(), at))
      done(report)
    },
    { capture: true },
  )
  // The click (or the right click's menu) that follows a press taken here must not also press what is under it.
  let swallow = false
  const takeMouse = (event: Event, input: string | undefined): void => {
    const action = capturing.get()
    if (action === null || input === undefined || ignore(event)) return
    if (local?.playing.get().length && !local.seats[local.selected.get()]?.mouse) return
    event.preventDefault()
    event.stopPropagation()
    const all = settings.get('bindings')
    settings.set('bindings', bindMouse(all, 0, action, input))
    done(bindReport(all[0]?.mouse ?? {}, action, input))
    if (event.type === 'pointerdown') swallow = true
  }
  const eat = (event: Event): void => {
    if (!swallow) return
    event.stopPropagation()
    event.preventDefault()
  }
  window.addEventListener('click', eat, { capture: true })
  window.addEventListener('contextmenu', eat, { capture: true })
  window.addEventListener('pointerup', () => setTimeout(() => (swallow = false)), { capture: true })
  window.addEventListener(
    'pointerdown',
    (event) => event.pointerType === 'mouse' && takeMouse(event, mouseInput({ type: 'pointerdown', ...pick(event) })),
    { capture: true },
  )
  window.addEventListener('wheel', (event) => takeMouse(event, mouseInput({ type: 'wheel', ...pick(event) })), {
    capture: true,
    passive: false,
  })
  return {
    reset(action?: string) {
      const all = settings.get('bindings')
      const defaults = settings.defaultBindings()
      const reset = local
        ? local.reset(all, defaults, action)
        : action
          ? resetAction(all, 0, action, defaults)
          : defaults
      settings.set('bindings', reset)
      status.set(action ? { word: 'actionBack', action } : { word: 'allBack' })
    },
    capturing,
    place,
    status,
    /** Starts `action` waiting for an input in its key place `at` (its key count to add one), or stops the wait. */
    wait(action: string | null, at = 0): void {
      place.set(at)
      capturing.set(action)
    },
    /**
     * Called once a frame with the pad button that went down, if any. True when it went to the waiting action, so
     * the screens do not also act on it. A firm stick push from rest binds too.
     */
    padButton(button: number | undefined): boolean {
      const action = capturing.get()
      if (action === null) return false
      if (local?.seats[local.selected.get()]?.keys !== undefined) return true
      const way = stickWatch.feed(axes())
      if (way !== undefined) {
        takePad(action, way)
        return true
      }
      if (button === undefined) return false
      if (button === startButton) status.set({ word: 'startRefused' })
      else if (button === backButton) done({ word: 'leftAsItWas' })
      else takePad(action, `button:${button}`)
      return true
    },
  }
}

const pick = (e: PointerEvent | WheelEvent) => ({
  button: 'button' in e ? e.button : 0,
  ctrlKey: e.ctrlKey,
  deltaX: 'deltaX' in e ? e.deltaX : 0,
  deltaY: 'deltaY' in e ? e.deltaY : 0,
})
