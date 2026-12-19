import { shownWord } from '../touch-places/word.ts'

type Asked = { word: string; ring: number; looks: unknown[]; report(face?: string): void }

/** Measure the word at each size before falling back to its initial. Keep the strip in sync after font changes. */
export function wordOrLetter(node: HTMLElement, asked: Asked) {
  let now = asked
  const fit = (): void => {
    node.textContent = now.word
    const measure = () => shownWord(now.word, node.offsetWidth, node.offsetHeight, now.ring)
    node.className = 'word'
    if (measure() !== now.word) {
      node.className = 'compact'
      node.textContent = measure()
      if (node.textContent !== now.word) node.className = ''
    }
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
