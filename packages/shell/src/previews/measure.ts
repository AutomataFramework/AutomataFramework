import type { ScreenProblem } from '@automataframework/core'

type Case = Pick<ScreenProblem, 'screen' | 'language' | 'size'>
const interactive =
  'button,a[href],input,select,textarea,[role=button],[role=switch],[role=slider],[role=radio],[role=checkbox]'
function label(node: HTMLElement) {
  const references = node
    .getAttribute('aria-labelledby')
    ?.split(/\s+/)
    .map((id) => node.ownerDocument.getElementById(id)?.textContent)
    .join(' ')
    .trim()
  const labels = 'labels' in node && (node as HTMLInputElement).labels
  return (
    references ||
    node.getAttribute('aria-label')?.trim() ||
    (labels &&
      Array.from(labels, (item) => item.textContent)
        .join(' ')
        .trim()) ||
    node.innerText.trim() ||
    node.querySelector('img')?.alt ||
    node.title
  )
}
function luminance(bytes: Uint8ClampedArray) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
    const value = bytes[index]! / 255
    return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  }, 0)
}
function contrast(context: CanvasRenderingContext2D, node: HTMLElement) {
  const paint = (colour: string) => {
    context.fillStyle = colour
    context.fillRect(0, 0, 1, 1)
  }
  const brightness = () => luminance(context.getImageData(0, 0, 1, 1).data)
  const layers: string[] = []
  for (let part: HTMLElement | null = node; part; part = part.parentElement) {
    const shape = part.querySelector(':scope > .shape > .body')
    if (shape) layers.push(getComputedStyle(shape).fill)
    layers.push(getComputedStyle(part).backgroundColor)
  }
  paint('white')
  layers.toReversed().forEach(paint)
  const background = brightness()
  paint(getComputedStyle(node).color)
  const text = brightness()
  return (Math.max(text, background) + 0.05) / (Math.min(text, background) + 0.05)
}
function rects(node: HTMLElement) {
  const range = document.createRange()
  return [...node.childNodes].flatMap((child) => {
    if (child.nodeType !== Node.TEXT_NODE || !child.textContent?.trim()) return []
    range.selectNodeContents(child)
    return [...range.getClientRects()].filter((box) => box.width && box.height)
  })
}
function outside(box: DOMRect, bounds: DOMRect) {
  return (
    box.left < bounds.left - 1 ||
    box.right > bounds.right + 1 ||
    box.top < bounds.top - 1 ||
    box.bottom > bounds.bottom + 1
  )
}
function visibleBounds(node: HTMLElement, root: HTMLElement) {
  let box = node.getBoundingClientRect()
  for (let part = node.parentElement; part && part !== root; part = part.parentElement) {
    const style = getComputedStyle(part)
    if (![style.overflowX, style.overflowY].some((item) => item === 'auto' || item === 'scroll')) continue
    const frame = part.getBoundingClientRect()
    const x = Math.max(box.left, frame.left),
      y = Math.max(box.top, frame.top)
    box = new DOMRect(x, y, Math.min(box.right, frame.right) - x, Math.min(box.bottom, frame.bottom) - y)
    if (box.width <= 0 || box.height <= 0) return
  }
  return box
}
export function measure(root: HTMLElement, selection: Case) {
  const problems: ScreenProblem[] = []
  const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!
  const safe = root.getBoundingClientRect()
  const style = getComputedStyle(root)
  for (const side of ['left', 'right', 'top', 'bottom'] as const) {
    const inset = parseFloat(style.getPropertyValue('--safe-' + side)) || 0
    if (side === 'left') safe.x += inset
    if (side === 'top') safe.y += inset
    if (side === 'left' || side === 'right') safe.width -= inset
    else safe.height -= inset
  }
  const boxes = new Map<HTMLElement, DOMRect>()
  const nodes = [...root.querySelectorAll<HTMLElement>('*')].filter((node) => node instanceof HTMLElement)
  const identify = (node: HTMLElement) => node.id || label(node) || node.localName + ' ' + (nodes.indexOf(node) + 1)
  for (const node of nodes) {
    const css = getComputedStyle(node)
    const box = node.getBoundingClientRect()
    if (!box.width || !box.height || css.visibility !== 'visible' || node.closest('[hidden],[aria-hidden=true]'))
      continue
    function report(check: ScreenProblem['check'], found: string, needed: string) {
      problems.push({ ...selection, element: identify(node), check, found, needed })
    }
    const target = node.matches(interactive) && !node.matches(':disabled')
    if (target) {
      if (Math.min(box.width, box.height) < 43.99)
        report('target', Math.round(box.width) + ' × ' + Math.round(box.height) + ' px', '44 × 44 px')
      if (!label(node)) report('name', 'No accessible name', 'A label for the control')
      if (node.tabIndex !== 0) report('focus', 'tabindex ' + node.tabIndex, 'Keyboard focus in reading order')
    }
    const text = rects(node)
    if (text.length) {
      const ratio = contrast(context, node)
      const minimum = parseFloat(css.fontSize) >= (Number(css.fontWeight) >= 700 ? 18.66 : 24) ? 3 : 4.5
      if (ratio < minimum) report('contrast', ratio.toFixed(2) + ':1', minimum + ':1')
      const lines = new Set(text.map((rect) => Math.round(rect.top))).size
      if (lines > 1 && (node.matches('.lbl,.val,[data-single-line]') || css.whiteSpace === 'nowrap' || target))
        report('wrap', lines + ' lines', 'One line')
      if (
        (['clip', 'hidden'].includes(css.overflowX) && node.scrollWidth > node.clientWidth + 1) ||
        (['clip', 'hidden'].includes(css.overflowY) && node.scrollHeight > node.clientHeight + 1)
      )
        report(
          'cut',
          node.scrollWidth + ' × ' + node.scrollHeight + ' px of text',
          node.clientWidth + ' × ' + node.clientHeight + ' px available',
        )
    }
    if (
      node
        .getAnimations()
        .some((animation) => animation.playState === 'running' && animation.effect?.getComputedTiming().activeDuration)
    )
      report('movement', 'Running animation', 'No movement with motion off')
    if (!target && !text.length) continue
    const visible = visibleBounds(node, root)
    if (!visible) continue
    if (outside(visible, safe))
      report('safeArea', 'Outside the safe area', 'Inside ' + safe.width + ' × ' + safe.height + ' px')
    if (!target && node.closest(interactive)) continue
    for (const [other, prior] of boxes) {
      if (other.contains(node)) continue
      if (
        Math.min(prior.right, visible.right) - Math.max(prior.left, visible.left) > 1 &&
        Math.min(prior.bottom, visible.bottom) - Math.max(prior.top, visible.top) > 1
      )
        report('overlap', 'Overlaps ' + identify(other), 'Separate boxes')
    }
    boxes.set(node, visible)
  }
  return problems
}
