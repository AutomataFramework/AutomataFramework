import { compactLabel, roomIn } from '../touch-places/word.ts'

type Asked = { word: string; ring: number; looks: unknown[]; report(face?: string): void }

/** Fit the whole label inside the ring. Keep the strip in sync after font changes. */
export function fitWord(node: HTMLElement, asked: Asked) {
  let now = asked
  const fit = (): void => {
    node.textContent = compactLabel(now.word)
    const scale = () => roomIn(now.ring, node.offsetHeight) / node.offsetWidth
    node.className = 'word'
    if (scale() < 1) node.className = 'compact'
    node.style.transform = scale() < 1 ? `scaleX(${scale()})` : ''
    now.report(node.textContent)
  }
  fit()
  const observer = new ResizeObserver(fit)
  observer.observe(node)
  return {
    update(next: Asked): void {
      now = next
      fit()
    },
    destroy() {
      observer.disconnect()
      now.report()
    },
  }
}
