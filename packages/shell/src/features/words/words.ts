/** What Paraglide's compiled `messages` module is: a function for each message name. */
type Message = (inputs?: Record<string, unknown>, options?: { locale?: string }) => string
export type Messages = Record<string, unknown>

/**
 * Where the framework's Vite plugin puts a game's own compiled words on the page, before the game's code runs;
 * `startGame` reads them from here when it is given no `messages`.
 */
export const wordsGlobal = '__automataWords'

/** The game's own words the Vite plugin put on the page, if any. */
export const pageWords = (): Messages | undefined =>
  (globalThis as Record<string, unknown>)[wordsGlobal] as Messages | undefined

const entry = <Value>(table: Record<string, Value> | undefined, name: string) =>
  table && Object.hasOwn(table, name) ? table[name] : undefined

const isMessage = (value: unknown): value is Message => typeof value === 'function'

/** A language written in its own words: "English", "Español". */
export function languageName(code: string): string {
  const name = new Intl.DisplayNames([code], { type: 'language' }).of(code) ?? code
  return name.charAt(0).toLocaleUpperCase(code) + name.slice(1)
}

/** A pack's word as a message: its `{name}` places filled from the inputs. */
const fill =
  (words: string): Message =>
  (inputs = {}) =>
    words.replace(/\{(\w+)\}/g, (place, key: string) => String(inputs[key] ?? place))

/**
 * Looks a word up by its message name in the language now chosen (or in `locale`, when named): first in the game's own
 * words, then in the shell's pack for that language (fetched when picked), then in the shell's built-in words. Paraglide
 * gives the English words wherever a language has none, so a missing word is never blank. A name nobody wrote comes back
 * as the name itself (or the plain text the game gave for it, such as its name); `automata check` names that file and word before a game ships.
 */
export function createWords(
  sources: { game?: Messages | undefined; shell: Messages; plain?: Record<string, string> },
  language: () => string,
  pack: (language: string) => Record<string, string> | undefined = () => undefined,
) {
  const find = (name: string, locale: string): Message | undefined => {
    // Keep device names and arrow caps consistent between the banner and remapping screen.
    const shared = name === 'deviceDesk' || name === 'arrows'
    const own = shared && isMessage(entry(sources.shell, name)) ? undefined : entry(sources.game, name)
    if (isMessage(own)) return own
    const packed = entry(pack(locale), name)
    if (packed) return fill(packed)
    const shell = entry(sources.shell, name)
    return isMessage(shell) ? shell : undefined
  }
  return {
    word(name: string, inputs: Record<string, unknown> = {}, locale = language()): string {
      const message = find(name, locale)
      return message ? message(inputs, { locale }) : (entry(sources.plain, name) ?? name)
    },
    has: (name: string): boolean => find(name, language()) !== undefined || entry(sources.plain, name) !== undefined,
  }
}
