import type { LoadedManifest } from '@automataframework/core'
import { atom, type ReadableAtom } from 'nanostores'
import { inFrame } from '../page/gestures.ts'

type Way = LoadedManifest['orientations']
type Device = { coarse: boolean; ownsScreen: boolean; held: Way; locked: boolean; dismissed: boolean }

export function turnOf(way: Way, device: Device) {
  return way !== 'both' &&
    device.coarse &&
    device.ownsScreen &&
    device.held !== way &&
    !device.locked &&
    !device.dismissed
    ? 'turn it'
    : 'fine'
}

export function watchTurn(way: Way, full: ReadableAtom<boolean>) {
  const asking = atom(false)
  const pointer = window.matchMedia('(pointer: coarse)')
  const orientation = screen.orientation as (ScreenOrientation & { lock?(way: Way): Promise<void> }) | undefined
  let dismissed = false
  let locked = false
  let request = 0
  function check() {
    const landscape = orientation?.type ? orientation.type.startsWith('landscape') : innerWidth > innerHeight
    asking.set(
      turnOf(way, {
        coarse: pointer.matches,
        ownsScreen: full.get() || !inFrame(),
        held: landscape ? 'landscape' : 'portrait',
        locked,
        dismissed,
      }) === 'turn it',
    )
  }
  if (way !== 'both')
    window.addEventListener(
      'keydown',
      (event) => {
        if (!asking.get()) return
        event.stopImmediatePropagation()
        if (event.key === 'Tab') document.getElementById('turn-dismiss')?.focus({ preventScroll: true })
        if (event.key !== 'Enter' && event.key !== ' ') event.preventDefault()
      },
      true,
    )
  function start() {
    if (way === 'both') return
    window.addEventListener('resize', check)
    pointer.addEventListener('change', check)
    orientation?.addEventListener('change', check)
    full.subscribe((on) => {
      const attempt = ++request
      if (on && pointer.matches && !dismissed && orientation?.lock) {
        locked = true
        void Promise.resolve()
          .then(() => orientation.lock?.(way))
          .catch(() => {
            if (attempt !== request) return
            locked = false
            check()
          })
      } else if (locked) {
        locked = false
        try {
          orientation?.unlock?.()
        } catch {
          // Some browsers already released the lock on exit.
        }
      }
      check()
    })
  }
  return {
    way,
    asking,
    start,
    dismiss() {
      dismissed = true
      check()
    },
  }
}
