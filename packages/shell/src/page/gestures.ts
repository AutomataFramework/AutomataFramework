const stop = (event: Event): void => event.preventDefault()

export function inFrame(): boolean {
  try {
    return window.self !== window.top
  } catch {
    return true
  }
}

const editable = 'input,textarea,select,[contenteditable=""],[contenteditable="true"]'

function stopOutsideEditor(event: Event): void {
  const target = event.target
  let element: Element | null = null
  if (target && 'closest' in target) element = target as Element
  else if (target && 'parentElement' in target) element = (target as Node).parentElement
  if (!element?.closest(editable)) event.preventDefault()
}

/** The whole panel ignores long presses. Only a running game takes over swipes. */
export function quietBrowser(
  box: HTMLElement,
  doc: Document = document,
  options: { waitForPress?: boolean } = {},
): { lockTouch(): void } {
  const framed = inFrame()
  for (const element of [doc.documentElement, doc.body]) {
    if (!framed) element.style.overscrollBehavior = 'none'
    element.style.overflow = 'hidden'
  }
  for (const element of [doc.documentElement, doc.body, box]) {
    Object.assign(element.style, {
      userSelect: 'none',
      webkitUserSelect: 'none',
      webkitTouchCallout: 'none',
      webkitTapHighlightColor: 'transparent',
    })
  }
  if (doc.head && !doc.querySelector('style[data-automata-gestures]')) {
    const style = doc.createElement('style')
    style.dataset['automataGestures'] = ''
    style.textContent = `${editable}{user-select:text;-webkit-user-select:text;-webkit-touch-callout:default}`
    doc.head.append(style)
  }
  for (const type of ['contextmenu', 'selectstart']) doc.addEventListener(type, stopOutsideEditor)
  for (const type of ['dblclick', 'gesturestart', 'gesturechange']) box.addEventListener(type, stop)

  let locked = false
  function lockTouch(): void {
    if (locked) return
    locked = true
    box.style.touchAction = 'none'
    box.addEventListener('touchmove', (event) => event.touches.length > 1 && event.preventDefault(), { passive: false })
  }
  if (options.waitForPress) box.style.touchAction = 'pan-x pan-y'
  else lockTouch()

  let viewport = doc.querySelector<HTMLMetaElement>('meta[name=viewport]')
  if (!viewport) {
    viewport = doc.createElement('meta')
    viewport.name = 'viewport'
    doc.head?.append(viewport)
  }
  viewport.content = 'width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover'
  return { lockTouch }
}
