import { expect, spyOn, test } from 'bun:test'
import { quietBrowser } from '../../../src/features/page/gestures.ts'

const panelElement = () => Object.assign(new EventTarget(), { style: {} }) as HTMLElement
const targetElement = (name: string) => ({
  closest: (selector: string) => (selector.split(/,\s*/).includes(name) ? {} : null),
})

function panel() {
  const box = panelElement()
  const styles: HTMLStyleElement[] = []
  const listeners = new Map<string, (event: Event) => void>()
  const doc = {
    documentElement: panelElement(),
    body: panelElement(),
    head: { append: (style: HTMLStyleElement) => styles.push(style) },
    createElement: () => ({ dataset: {} }),
    querySelector: (selector: string) => (selector === 'style[data-automata-gestures]' ? styles[0] : {}),
    addEventListener: (type: string, listener: (event: Event) => void) => listeners.set(type, listener),
  } as unknown as Document
  function prevented(type: string, target: object) {
    const event = new Event(type, { cancelable: true })
    Object.defineProperty(event, 'target', { value: target })
    listeners.get(type)?.(event)
    return event.defaultPrevented
  }
  function move(fingers: number) {
    const event = Object.assign(new Event('touchmove', { cancelable: true }), { touches: { length: fingers } })
    box.dispatchEvent(event)
    return event.defaultPrevented
  }
  return { doc, box, styles, prevented, move }
}

test('the whole panel suppresses selection and callouts, but only the game locks touch by default', () => {
  const { doc, box, move } = panel()
  quietBrowser(box, doc)
  for (const element of [doc.documentElement, doc.body, box]) {
    expect(element.style).toMatchObject({
      userSelect: 'none',
      webkitUserSelect: 'none',
      webkitTouchCallout: 'none',
      webkitTapHighlightColor: 'transparent',
    })
  }
  for (const root of [doc.documentElement, doc.body]) {
    expect(root.style.touchAction).not.toBe('none')
    expect(root.style.overflow).toBe('hidden')
  }
  expect(box.style.touchAction).toBe('none')
  expect(move(2)).toBe(true)
  expect(move(1)).toBe(false)
})

test('the cover allows panning and two fingers until the game locks touch once', () => {
  const { doc, box, move } = panel()
  const listen = spyOn(box, 'addEventListener')
  const browser = quietBrowser(box, doc, { waitForPress: true })
  expect(box.style.touchAction).toBe('pan-x pan-y')
  expect(move(2)).toBe(false)
  browser.lockTouch()
  browser.lockTouch()
  expect(box.style.touchAction).toBe('none')
  expect(move(2)).toBe(true)
  expect(move(1)).toBe(false)
  expect(listen.mock.calls.filter(([type]) => type === 'touchmove')).toHaveLength(1)
})

for (const type of ['contextmenu', 'selectstart']) {
  test(`${type} works only on editable controls and their text`, () => {
    const { doc, box, prevented } = panel()
    quietBrowser(box, doc)
    const header = targetElement('header')
    for (const target of [doc.body, header, targetElement('button'), { parentElement: header }]) {
      expect(prevented(type, target)).toBe(true)
    }
    for (const name of ['input', 'textarea', 'select', '[contenteditable="true"]', '[contenteditable=""]']) {
      expect(prevented(type, targetElement(name))).toBe(false)
    }
    expect(prevented(type, { parentElement: targetElement('[contenteditable="true"]') })).toBe(false)
  })
}

test('one stylesheet restores text selection and callouts on editable controls', () => {
  const { doc, box, styles } = panel()
  quietBrowser(box, doc)
  quietBrowser(box, doc)
  expect(styles).toHaveLength(1)
  expect(styles[0]?.dataset['automataGestures']).toBe('')
  expect(styles[0]?.textContent).toBe(
    'input,textarea,select,[contenteditable=""],[contenteditable="true"]{user-select:text;-webkit-user-select:text;-webkit-touch-callout:default}',
  )
})
