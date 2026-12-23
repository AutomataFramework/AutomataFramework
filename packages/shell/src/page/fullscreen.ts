import { atom } from 'nanostores'

type Doc = Document & {
  webkitExitFullscreen?(): void
  webkitFullscreenEnabled?: boolean
  webkitFullscreenElement?: Element | null
}
type Box = HTMLElement & { webkitRequestFullscreen?(): void }

/**
 * What the page's Full screen takes: the game's part, or, when the game placed its controls strip outside that part,
 * the nearest part holding both, so the strip stays in view. The whole page stands for its body.
 */
export function fullscreenPart(root: HTMLElement, strip?: HTMLElement): HTMLElement {
  let part = root
  if (strip) while (!part.contains(strip) && part.parentElement) part = part.parentElement
  return part === part.ownerDocument.body ? part.ownerDocument.documentElement : part
}

/** Full screen where the browser allows it (Safari on iPhone does not). `on` follows the browser, Escape included. */
export function createFullscreen(box: Box, doc: Doc = document) {
  const can = doc.fullscreenEnabled === true || doc.webkitFullscreenEnabled === true
  const current = (): boolean => (doc.fullscreenElement ?? doc.webkitFullscreenElement ?? null) !== null
  const on = atom(current())
  for (const type of ['fullscreenchange', 'webkitfullscreenchange']) doc.addEventListener(type, () => on.set(current()))
  async function enter(): Promise<boolean> {
    if (!can || current()) return current()
    try {
      if (box.requestFullscreen) await box.requestFullscreen({ navigationUI: 'hide' })
      else {
        // Legacy WebKit reports entry later by event. A denied request must never hold startup.
        if (!box.webkitRequestFullscreen) return false
        box.webkitRequestFullscreen()
        return true
      }
    } catch {
      return false
    }
    on.set(current())
    return current()
  }
  return {
    enter,
    can,
    on,
    /** Goes full screen, or back. Called from the button press itself, which browsers require. */
    toggle(): void {
      if (!can) return
      if (!current()) void enter()
      else if (doc.exitFullscreen) void doc.exitFullscreen().catch(() => {})
      else doc.webkitExitFullscreen?.()
    },
  }
}
