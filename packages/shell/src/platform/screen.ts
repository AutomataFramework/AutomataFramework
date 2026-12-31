import type { HostPort } from '@automataframework/core'
import { atom } from 'nanostores'

type Page = Document & {
  webkitExitFullscreen?(): void
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element | null
}
type Box = HTMLElement & { webkitRequestFullscreen?(): void }
const target = Symbol('fullscreen target')

function safeArea() {
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none'
  for (const side of ['top', 'right', 'bottom', 'left'])
    probe.style.setProperty(side, `env(safe-area-inset-${side}, 0px)`)
  document.documentElement.append(probe)
  const style = getComputedStyle(probe)
  const area = {
    top: parseFloat(style.top),
    right: parseFloat(style.right),
    bottom: parseFloat(style.bottom),
    left: parseFloat(style.left),
  }
  probe.remove()
  return area
}

function framed() {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

export function browserScreen(doc: Page = document) {
  const enabled = doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true
  const current = () => !!(doc.fullscreenElement ?? doc.webkitFullscreenElement)
  async function setFull(full: boolean, box: Box = doc.documentElement) {
    if (current() === full) return true
    if (!enabled) return false
    try {
      if (full) {
        if (box.requestFullscreen) await box.requestFullscreen({ navigationUI: 'hide' })
        else if (box.webkitRequestFullscreen) {
          box.webkitRequestFullscreen()
          return true
        }
      } else if (doc.exitFullscreen) await doc.exitFullscreen()
      else doc.webkitExitFullscreen?.()
      return current() === full
    } catch {
      return false
    }
  }
  return {
    enabled,
    framed: framed(),
    get full() {
      return current()
    },
    get safeArea() {
      return safeArea()
    },
    setFull,
    [target]: setFull,
    async lockOrientation(way: 'landscape' | 'portrait' | 'any') {
      const orientation = window.screen.orientation as ScreenOrientation & { lock?(way: string): Promise<void> }
      try {
        if (way === 'any') orientation.unlock()
        else if (orientation.lock) await orientation.lock(way)
        else return false
        return true
      } catch {
        return false
      }
    },
    onChange(listener: () => void) {
      const controller = new AbortController()
      const options = { signal: controller.signal }
      for (const type of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(type, listener, options)
      window.addEventListener('resize', listener, options)
      window.screen.orientation?.addEventListener('change', listener, options)
      return () => controller.abort()
    },
  }
}

export function screenControls({ screen, can }: HostPort, root: HTMLElement, box: HTMLElement, strip?: HTMLElement) {
  const on = atom(screen.full)
  const safeRoot = root === document.body ? root : box
  const update = () => {
    on.set(screen.full)
    for (const [side, value] of Object.entries(screen.safeArea)) {
      const property = '--automata-safe-' + side
      if (value > 0) safeRoot.style.setProperty(property, value + 'px')
      else safeRoot.style.removeProperty(property)
    }
  }
  screen.onChange(update)
  update()
  let page = root
  if (strip) while (!page.contains(strip) && page.parentElement) page = page.parentElement
  function controls(element: HTMLElement) {
    const enter = () =>
      target in screen ? (screen as ReturnType<typeof browserScreen>)[target](true, element) : screen.setFull(true)
    return {
      can: can.fullscreen,
      on,
      enter,
      toggle: () => {
        if (screen.full) void screen.setFull(false)
        else void enter()
      },
    }
  }
  return {
    page: controls(page === document.body ? document.documentElement : page),
    game: controls(box),
    framed: 'framed' in screen && screen.framed === true,
  }
}
