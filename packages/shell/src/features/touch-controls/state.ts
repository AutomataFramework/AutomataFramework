import type { Action } from '@automataframework/core'
import { type ReadableAtom, atom, computed } from 'nanostores'
import type { Settings, TouchPlace } from '../settings/settings.ts'
import { moved, placesFor, resized, touchActions } from './layout.ts'

type TouchSetting = {
  store: ReadableAtom<Settings>
  get(name: 'touch'): TouchPlace[]
  set(name: 'touch', value: TouchPlace[]): void
}

/** True when the page's address asks for the touch controls on any screen, a computer's too: `?touch`. */
export const wantsTouch = (search: string): boolean => new URLSearchParams(search).has('touch')

/** The on-screen controls: which actions get one, where they sit, and when they show. */
export function createTouchState(actions: Action[], settings: TouchSetting) {
  const onTouch = touchActions(actions)
  const places = (): TouchPlace[] => placesFor(onTouch, settings.get('touch'))
  const change = (index: number, how: (place: TouchPlace) => TouchPlace): void => {
    const all = [...places()]
    const place = all[index]
    if (!place) return
    all[index] = how(place)
    settings.set('touch', all)
  }
  // Shown at first on a touch screen; hidden by keys or a pad, shown again by a touch. `?touch` keeps them shown
  // through keys and pads too, so a game made at a computer can be tried with them.
  const pinned = wantsTouch(location.search)
  const shown = atom(pinned || globalThis.matchMedia?.('(pointer: coarse)').matches === true)
  const setShown = shown.set.bind(shown)
  shown.set = (on) => setShown(on || pinned)
  window.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && shown.set(true), { capture: true })
  // The key caps show the pad's buttons once a pad is used on the screens, and the keys again once a key is pressed.
  const usingPad = atom(false)
  // And the mouse's clicks once the mouse is used, until a key or a pad.
  const usingMouse = atom(false)
  // Heard first, on the way down, so a key that goes to a waiting remap still counts as a key here.
  window.addEventListener(
    'keydown',
    () => {
      shown.set(false)
      usingPad.set(false)
      usingMouse.set(false)
    },
    { capture: true },
  )
  window.addEventListener(
    'pointerdown',
    (e) => {
      usingMouse.set(e.pointerType === 'mouse')
      if (e.pointerType === 'mouse') usingPad.set(false)
    },
    { capture: true },
  )
  return {
    shown,
    usingPad,
    usingMouse,
    pick: atom(0),
    controls: computed(settings.store, (all) => {
      const at = placesFor(onTouch, all.touch)
      return onTouch.map((action, index) => ({
        action: action.id,
        label: action.label,
        kind: action.kind,
        place: at[index] ?? { x: 0.5, y: 0.5, size: 1 },
      }))
    }),
    move: (index: number, x: number, y: number): void => change(index, (place) => moved(place, x, y)),
    resize: (index: number, by: number): void => change(index, (place) => resized(place, by)),
    reset: (): void => settings.set('touch', []),
  }
}
