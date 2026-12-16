/** The room for a word inside a button's ring of `ring` px: the square inside the circle, less its border. */
export const roomIn = (ring: number): number => ring * 0.7 - 4

/** What a button shows: its whole word when it is `width` px wide and fits inside the ring, else its first letter. */
export const shownWord = (word: string, width: number, ring: number): string =>
  width <= roomIn(ring) ? word : (Array.from(word)[0] ?? '')

type Asked = { word: string; ring: number; looks: unknown[] }

/**
 * A Svelte action: the span shows its button's whole word when it fits on one line inside the ring at the player's
 * text size and letters (`looks`), else its first letter. Measured again when any of them changes and once the
 * fonts have loaded.
 */
export function wordOrLetter(node: HTMLElement, asked: Asked) {
  let now = asked
  // A whole word is drawn smaller than a lone letter (the `word` class), and measured at that size.
  const fit = (): void => {
    node.textContent = now.word
    node.classList.add('word')
    node.textContent = shownWord(now.word, node.getBoundingClientRect().width, now.ring)
    node.classList.toggle('word', node.textContent === now.word)
  }
  fit()
  void document.fonts?.ready.then(fit)
  return {
    update(next: Asked): void {
      now = next
      fit()
    },
  }
}
