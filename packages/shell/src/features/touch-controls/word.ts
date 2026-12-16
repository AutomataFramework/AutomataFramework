/**
 * The room for one line `height` px tall across the middle of a button's ring of `ring` px: the circle's width at the
 * line's top and bottom, inside its 2 px border, less 4 px each side.
 */
export const roomIn = (ring: number, height: number): number =>
  2 * Math.sqrt(Math.max(0, (ring / 2 - 2) ** 2 - (height / 2) ** 2)) - 8

/** What a button shows: its whole word when its line (`width` by `height` px) fits inside the ring, else its letter. */
export const shownWord = (word: string, width: number, height: number, ring: number): string =>
  width <= roomIn(ring, height) ? word : (Array.from(word)[0] ?? '')

type Asked = { word: string; ring: number; looks: unknown[] }

/** A Svelte action: the whole word or its letter, fitted again as `looks` (text size, letters) or a late font change. */
export function wordOrLetter(node: HTMLElement, asked: Asked) {
  let now = asked
  // A whole word is drawn smaller than a lone letter (the `word` class), and measured at that size, laid out (a
  // control fading in is drawn scaled).
  const fit = (): void => {
    node.textContent = now.word
    node.classList.add('word')
    node.textContent = shownWord(now.word, node.offsetWidth, node.offsetHeight, now.ring)
    node.classList.toggle('word', node.textContent === now.word)
  }
  fit()
  // A font that comes in late changes what is shown's size: measured again then. Once fitted, the size stays.
  const measure = new ResizeObserver(fit)
  measure.observe(node)
  return {
    update(next: Asked): void {
      now = next
      fit()
    },
    destroy: (): void => measure.disconnect(),
  }
}
