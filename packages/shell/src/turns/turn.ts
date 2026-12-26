import type { LoadedManifest, HostPort } from '@automataframework/core'
import { atom, type ReadableAtom } from 'nanostores'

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

export function watchTurn(way: Way, full: ReadableAtom<boolean>, display: HostPort['screen'], framed: boolean) {
  const asking = atom(false)
  const pointer = window.matchMedia('(pointer: coarse)')
  const orientation = screen.orientation
  let dismissed = false
  let locked = false
  let request = 0
  function check() {
    const landscape = orientation?.type ? orientation.type.startsWith('landscape') : innerWidth > innerHeight
    asking.set(
      turnOf(way, {
        coarse: pointer.matches,
        ownsScreen: full.get() || !framed,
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
    if (!way || way === 'both') return
    display.onChange(check)
    pointer.addEventListener('change', check)
    full.subscribe((on) => {
      const attempt = ++request
      if (on && pointer.matches && !dismissed) {
        locked = true
        void display.lockOrientation(way).then((granted) => {
          if (attempt !== request) return
          locked = granted
          check()
        })
      } else if (locked) {
        locked = false
        void display.lockOrientation('any')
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
