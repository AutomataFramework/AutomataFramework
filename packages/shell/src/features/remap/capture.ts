import type { Bindings } from '@automataframework/core'
import { atom } from 'nanostores'
import { bindKey, bindPad, canTake } from './remap.ts'

type BindingsSetting = { get(name: 'bindings'): Bindings[]; set(name: 'bindings', value: Bindings[]): void }

/**
 * "Press a key…": the action waiting for its new key or pad button. While one waits, the next key is its key (Escape
 * leaves it as it was), and the next pad button is its button (B leaves it as it was).
 */
export function createCapture(settings: BindingsSetting) {
  const capturing = atom<string | null>(null)
  window.addEventListener(
    'keydown',
    (event) => {
      const action = capturing.get()
      if (action === null) return
      event.preventDefault()
      event.stopPropagation()
      if (event.code !== 'Escape' && canTake(event.code))
        settings.set('bindings', bindKey(settings.get('bindings'), 0, action, event.code))
      capturing.set(null)
    },
    { capture: true },
  )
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
