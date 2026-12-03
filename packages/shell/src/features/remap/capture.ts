import type { Action, Bindings } from '@automataframework/core'
import { atom } from 'nanostores'
import { bindKey, bindMouse, bindPad, canTake, mouseInput } from './remap.ts'

type BindingsSetting = {
  get(name: 'bindings'): Bindings[]
  set(name: 'bindings', value: Bindings[]): void
  defaultBindings(): Bindings[]
}

/**
 * "Press a key…": the action waiting for its new key, pad button or mouse input. While one waits, the next key is its
 * key (Escape leaves it as it was), the next pad button is its button (B leaves it as it was), and the next mouse
 * click or scroll is its click or scroll (Command: the action stays the same, only what gives it changes).
 */
export function createCapture(
  settings: BindingsSetting,
  actions: Action[],
  ignore: (event: Event) => boolean = () => false,
) {
  const capturing = atom<string | null>(null)
  window.addEventListener(
    'keydown',
    (event) => {
      const action = capturing.get()
      // A key on the controls banner is not the action's new key, and leaves it waiting.
      if (action === null || ignore(event)) return
      event.preventDefault()
      event.stopPropagation()
      if (event.code !== 'Escape' && canTake(event.code))
        settings.set(
          'bindings',
          bindKey(settings.get('bindings'), 0, action, event.code, { actions, defaults: settings.defaultBindings() }),
        )
      capturing.set(null)
    },
    { capture: true },
  )
  // The click (or the right click's menu) that follows a press taken here must not also press what is under it.
  let swallow = false
  const takeMouse = (event: Event, input: string | undefined): void => {
    const action = capturing.get()
    if (action === null || input === undefined || ignore(event)) return
    event.preventDefault()
    event.stopPropagation()
    settings.set('bindings', bindMouse(settings.get('bindings'), 0, action, input))
    capturing.set(null)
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
    capturing,
    /** True when the pad button went to the waiting action, so the screens do not also act on it. */
    padButton(button: number | undefined): boolean {
      const action = capturing.get()
      if (action === null || button === undefined || button === 9) return false
      if (button !== 1) settings.set('bindings', bindPad(settings.get('bindings'), 0, action, `button:${button}`))
      capturing.set(null)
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
