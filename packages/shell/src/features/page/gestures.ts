const stop = (event: Event): void => event.preventDefault()

export function inFrame(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

/**
 * Turns off what the browser does with touches and clicks over the game: scrolling, pull to refresh and swipe back
 * (`overscroll-behavior`), pinch and double-tap zoom (`touch-action`, Safari's gesture events, the viewport), text
 * selection, the long-press menu and the right-click menu. A file picker the shell opens still works.
 */
export function quietBrowser(box: HTMLElement, doc: Document = document): void {
  const framed = inFrame()
  for (const element of [doc.documentElement, doc.body]) {
    if (!framed) element.style.overscrollBehavior = 'none'
    element.style.overflow = 'hidden'
  }
  Object.assign(box.style, {
    touchAction: 'none',
    userSelect: 'none',
    webkitUserSelect: 'none',
    webkitTouchCallout: 'none',
    webkitTapHighlightColor: 'transparent',
  })
  for (const type of ['contextmenu', 'selectstart', 'dblclick', 'gesturestart', 'gesturechange']) {
    box.addEventListener(type, stop)
  }
  // Two fingers moving is a pinch: the game may read them, the page does not zoom.
  box.addEventListener('touchmove', (event) => event.touches.length > 1 && event.preventDefault(), { passive: false })
  let viewport = doc.querySelector<HTMLMetaElement>('meta[name=viewport]')
  if (!viewport) {
    viewport = doc.createElement('meta')
    viewport.name = 'viewport'
    doc.head.append(viewport)
  }
  viewport.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
}
