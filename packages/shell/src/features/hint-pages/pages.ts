import { tick } from 'svelte'

/** Page the controls strip at hint boundaries. Keep hidden hints measurable across font and size changes. */
export function pages(line: HTMLElement, changed: (before: boolean, after: boolean) => void) {
  let live = true
  let start = 0
  let next = 0
  const history: number[] = []
  function measure() {
    const hints = Array.from(line.children) as HTMLElement[]
    const gap = parseFloat(getComputedStyle(line).columnGap) || 0
    const available = Math.floor(line.getBoundingClientRect().width)
    let width = 0
    next = start
    for (const [index, hint] of hints.entries()) {
      const end = width + hint.getBoundingClientRect().width
      const visible = index === next && (index === start || Math.ceil(end) <= available)
      hint.style.position = visible ? '' : 'absolute'
      hint.style.visibility = visible ? '' : 'hidden'
      if (visible) {
        next++
        width = end + gap
      }
    }
    changed(start > 0, next < hints.length)
  }
  function reset() {
    start = history.length = 0
    measure()
  }
  // A taller hint changes the row height as we turn the page. Only a new width changes what fits.
  let lastWidth = line.clientWidth
  const observer = new ResizeObserver(() => {
    if (line.clientWidth === lastWidth) return
    lastWidth = line.clientWidth
    reset()
  })
  observer.observe(line)
  void document.fonts?.ready.then(() => live && reset())
  document.fonts?.addEventListener('loadingdone', reset)
  const update = async () => {
    await tick()
    if (!live) return
    reset()
  }
  return {
    update,
    turn(step: number) {
      if (step > 0) {
        history.push(start)
        start = next
      } else start = history.pop() ?? 0
      measure()
    },
    destroy() {
      live = false
      observer.disconnect()
      document.fonts?.removeEventListener('loadingdone', reset)
      for (const hint of Array.from(line.children)) hint.removeAttribute('style')
    },
  }
}
