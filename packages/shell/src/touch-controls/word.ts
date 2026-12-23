import { clamp, length2D } from '@automataframework/core'
import { compactLabel, roomIn } from '../touch-layout/word.ts'

type Asked = { word: string; ring: number; looks: unknown[]; report(face?: string): void }

/** Fit the whole label inside the ring. Keep the strip in sync after font changes. */
export function fitWord(node: HTMLElement, asked: Asked) {
  let now = asked
  const fit = (): void => {
    node.textContent = compactLabel(now.word)
    node.style.fontSize = ''
    node.className = 'word'
    if (roomIn(now.ring, node.offsetHeight) < node.offsetWidth) node.className = 'compact'
    const ratio = roomIn(now.ring, node.offsetHeight) / Math.max(1, node.offsetWidth)
    const scale = clamp(ratio, 0.85, 1)
    if (ratio < scale && node.offsetWidth) {
      const diagonal = length2D({ x: node.offsetWidth * scale, y: node.offsetHeight })
      const size = Number.parseFloat(getComputedStyle(node).fontSize)
      node.style.fontSize = Math.max(1, (size * (now.ring - 12)) / diagonal) + 'px'
    }
    node.style.transform = scale < 1 ? `scaleX(${scale})` : ''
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
