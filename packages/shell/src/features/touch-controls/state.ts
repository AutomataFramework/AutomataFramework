import type { Action, Bindings } from '@automataframework/core'
import { type ReadableAtom, atom, computed } from 'nanostores'
import type { Device } from '../device/device.ts'
import type { Settings, TouchPlace } from '../settings/settings.ts'
import { shortBoxHeight } from '../touch-arcs/arcs.ts'
import {
  type Box,
  type BoxShape,
  drawnBox,
  pauseOf,
  placesFor,
  resized,
  shown as shownAt,
  touchActions,
} from '../touch-places/places.ts'
import { dropped } from '../touch-drop/dropped.ts'
import { createDraft } from './draft.ts'

type TouchSetting = {
  store: ReadableAtom<Settings>
  get(name: 'touch'): TouchPlace[]
  get(name: 'bindings'): Bindings[]
  set(name: 'touch', value: TouchPlace[]): void
  set(name: 'bindings', value: Bindings[]): void
}
/** What the layout editor changes: where the controls sit, and which of player 1's actions are tapped. */
type Kept = { touch: TouchPlace[]; tap: string[] }

/** True when the page's address asks for the touch controls on any screen, a computer's too: `?touch`. */
export const wantsTouch = (search: string): boolean => new URLSearchParams(search).has('touch')

/** The on-screen controls: which actions get one, where they sit, and when they show. */
export function createTouchState(
  actions: Action[],
  settings: TouchSetting,
  device: ReadableAtom<Device>,
  safeBox: ReadableAtom<Box>,
) {
  const onTouch = touchActions(actions)
  // A screen held upright, sideways, or sideways in a short box starts its controls in its own places; turning it moves
  // them. The box is the safe box the controls sit in, known even while they are not drawn: a top bar can sit above it.
  const portrait = globalThis.matchMedia?.('(orientation: portrait)')
  const upright = atom(portrait?.matches === true)
  portrait?.addEventListener?.('change', (event) => upright.set(event.matches))
  const box = computed(safeBox, ({ width, height }): Box => ({ width, height }))
  // A tablet held upright has the room a sideways phone has, so its arc grows the same way (the bigger-size mockup).
  const shape = computed([upright, box], (isUpright, { width, height }): BoxShape =>
    isUpright && width < 500 ? 'upright' : height > 0 && height <= shortBoxHeight ? 'short' : 'sideways',
  )
  const draft = createDraft<Kept>(
    () => ({ touch: settings.get('touch'), tap: settings.get('bindings')[0]?.tap ?? [] }),
    (kept) => {
      settings.set('touch', kept.touch)
      const [first, ...rest] = settings.get('bindings')
      if (first) settings.set('bindings', [{ ...first, tap: kept.tap }, ...rest])
    },
  )
  const change = (index: number, how: (place: TouchPlace) => TouchPlace): void =>
    draft.change((kept) => {
      const all = [...placesFor(onTouch, kept.touch, shape.get())]
      const place = all[index]
      if (place) all[index] = how(place)
      return { ...kept, touch: all }
    })
  // Shown at first on a touch screen; hidden by keys or a pad, shown again by a touch. `?touch` keeps them shown
  // through keys and pads too, so a game made at a computer can be tried with them.
  const pinned = wantsTouch(location.search)
  const shown = atom(pinned || globalThis.matchMedia?.('(pointer: coarse)').matches === true)
  const setShown = shown.set.bind(shown)
  shown.set = (on) => setShown(on || pinned)
  window.addEventListener('pointerdown', (e) => e.pointerType === 'touch' && shown.set(true), { capture: true })
  window.addEventListener('keydown', () => shown.set(false), { capture: true })
  const controls = computed([settings.store, draft.store, shape], (all, drafted, boxShape) => {
    const at = placesFor(onTouch, (drafted ?? all).touch, boxShape)
    return onTouch.map((action, index) => ({
      action: action.id,
      axis: action.axis,
      label: action.label,
      kind: action.kind,
      place: at[index] ?? { from: 'right' as const, across: 0, up: 0, size: 1 },
    }))
  })
  const drawn = computed([controls, box], (kept, now) => {
    if (now.width === 0) return kept
    const fitted = shownAt(kept, now, pauseOf(now))
    return kept.map((control, at) => ({ ...control, place: fitted[at]?.place ?? control.place }))
  })
  /** A kept place moved so it is drawn with its middle at `x`, `y` (px in the box), on the editor's grid. */
  const move = (index: number, x: number, y: number, grid?: number): void =>
    change(index, () => dropped(controls.get(), index, x, y, box.get(), grid))
  /** A kept place moved so what is drawn moves exactly `dx`, `dy` px (a move button). */
  const nudge = (index: number, dx: number, dy: number): void => {
    const control = drawn.get()[index]
    if (!control) return
    const { left, top, right, bottom } = drawnBox(control, box.get())
    move(index, (left + right) / 2 + dx, (top + bottom) / 2 + dy, 1)
  }
  return {
    shown,
    // The key caps show the pad's buttons after the pad, and the mouse's clicks after the mouse (`watchDevice`).
    usingPad: computed(device, (now) => now === 'pad'),
    usingMouse: computed(device, (now) => now === 'mouse'),
    pick: atom(0),
    box,
    /** The places kept (or drafted in the editor), each with its control. */
    controls,
    /** What is drawn, in play and in the editor: the kept layout at the biggest size that fits the box. */
    drawn,
    move: (index: number, x: number, y: number): void => move(index, x, y),
    nudge,
    resize: (index: number, by: number): void => change(index, (place) => resized(place, by)),
    /** Puts the controls back where they came, in the draft while the editor is open. */
    reset: (): void => draft.change((kept) => ({ ...kept, touch: [] })),
    /** The layout editor: nothing is kept until `save`; leaving it any other way is Cancel. */
    edit: {
      begin: draft.begin,
      save: draft.save,
      cancel: draft.cancel,
      taps: computed([settings.store, draft.store], (all, drafted) => drafted?.tap ?? all.bindings[0]?.tap ?? []),
      setTap: (action: string, on: boolean): void =>
        draft.change((kept) => ({
          ...kept,
          tap: [...kept.tap.filter((one) => one !== action), ...(on ? [action] : [])],
        })),
    },
  }
}
