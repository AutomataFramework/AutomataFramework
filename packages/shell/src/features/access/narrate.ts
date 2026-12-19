/** Says words out loud. The browser's own voice by default; a test hands in its own. */
export type Speaker = { say(words: string, language: string): void }

/** The browser's voice: a new line stops the one before, so the newest thing is what is heard. Nothing without one. */
export function browserSpeaker(): Speaker | undefined {
  const voice = globalThis.speechSynthesis
  if (!voice || typeof SpeechSynthesisUtterance === 'undefined') return undefined
  return {
    say(words, language): void {
      voice.cancel()
      const line = new SpeechSynthesisUtterance(words)
      line.lang = language
      voice.speak(line)
    },
  }
}

/** A message in the language chosen, with its inputs filled in. */
type Word = (name: string, inputs?: Record<string, string>) => string

/** The words of a part as they are read: what is hidden from a screen reader (arrows, marks) is left out. */
function spoken(part: Element): string {
  const copy = part.cloneNode(true) as Element
  for (const hidden of copy.querySelectorAll('[aria-hidden="true"]')) hidden.remove()
  return (copy.textContent ?? '')
    .replace(/^\s*‹\s*/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** What a person hears for a part of a screen: its name, then where it stands (on or off, its value, its level). */
function describe(part: Element, word: Word): string {
  const label = part.querySelector('.lbl')
  const value = part.querySelector('.val')?.textContent?.trim()
  const name = part.getAttribute('aria-label') ?? (label ? spoken(label) : spoken(part))
  // A drop-down's heading (its `data-fold` mark, written by `fold/`): its name, then open or closed.
  const fold = part.getAttribute('data-fold')
  if (fold === 'open' || fold === 'closed') return word(fold === 'open' ? 'sectionOpen' : 'sectionClosed', { name })
  const checked = part.getAttribute('aria-checked')
  if (part.getAttribute('role') === 'switch' && checked !== null)
    return `${name}, ${word(checked === 'true' ? 'on' : 'off')}`
  if (value) return `${name}, ${value}`
  if (part.getAttribute('role') === 'radio' && checked === 'true') return `${name}, ${word('chosen')}`
  if (part instanceof HTMLInputElement && part.type === 'range') return `${name}, ${part.value}`
  // A slider drawn by hand (the replay's line) says its value in words, as a screen reader reads it.
  const valueText = part.getAttribute('aria-valuetext')
  if (valueText) return `${name}, ${valueText}`
  const level = part.closest('.steps')?.querySelector('.stepval span')?.textContent?.trim()
  return level ? `${name}. ${level}` : name
}

/** A question's own words, read once as it opens, before its first part (its count is not said again). */
function opening(part: Element): string {
  const question = part.closest<HTMLElement>('[data-spoken]')
  const words = question?.dataset.spoken ?? ''
  question?.removeAttribute('data-spoken')
  return words ? `${words} ` : ''
}

/**
 * Read menus aloud (Observer on the focus and the screens): each screen's title when it opens, and each part as it
 * takes the focus, in the language chosen. The title goes with the first part to take the focus; with no focus (a
 * finger), it is said alone.
 */
export function createNarrator(parts: {
  root: HTMLElement
  on(): boolean
  language(): string
  word: Word
  speaker: Speaker | undefined
}) {
  const { root, speaker } = parts
  let title = ''
  let titleDue: ReturnType<typeof setTimeout> | undefined
  // A screen opened and not yet drawn: a part focused before its first frame reads the title from the page itself.
  let drawing = false
  const titleNow = (): string =>
    root.querySelector('.view h1, .view .splash')?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  const say = (words: string): void => {
    if (parts.on() && words) speaker?.say(words, parts.language())
  }
  root.addEventListener('focusin', (event) => {
    if (drawing) title = titleNow()
    drawing = false
    const part = event.target as Element
    const note = part.closest('.item')?.querySelector('.row-note')?.textContent?.trim()
    const said = opening(part) + describe(part, parts.word) + (note ? '. ' + note : '')
    clearTimeout(titleDue)
    say(title ? `${title}. ${said}` : said)
    title = ''
  })
  // A drop-down's heading keeps the focus when pressed, so its new state is said once it is drawn.
  root.addEventListener('click', (event) => {
    const heading = (event.target as Element).closest('[data-fold]')
    if (heading) requestAnimationFrame(() => say(describe(heading, parts.word)))
  })
  return {
    say,
    /** A screen opened: its title is said with the first part that takes the focus, or alone soon after. */
    opened(): void {
      // The new screen is drawn on the next frame; its title is read from the page then.
      drawing = true
      requestAnimationFrame(() => {
        if (!drawing) return
        drawing = false
        title = titleNow()
        clearTimeout(titleDue)
        titleDue = setTimeout(() => {
          say(title)
          title = ''
        }, 250)
      })
    },
  }
}
