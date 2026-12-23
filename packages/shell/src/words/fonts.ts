import { type Look, plain } from '../theme/default.ts'

/** The three languages whose letters Noto Sans keeps in a family of their own, each fetched only when picked. */
const ownLetters = [
  ['ja', "'Noto Sans JP'"],
  ['zh', "'Noto Sans SC'"],
  ['ko', "'Noto Sans KR'"],
] as const

/**
 * The framework's letters for the language on, set as `--automata-letters` on the page's root: Noto Sans, then the
 * three, the language's own first, so a letter they share is drawn the way the language on draws it. The one place a
 * Noto family is spelled.
 */
export const lettersOf = (language: string): string =>
  ["'Noto Sans'", ...ownLetters.toSorted(([a], [b]) => +(b === language) - +(a === language)).map(([, f]) => f)].join(
    ', ',
  )

const generic = /^(serif|sans-serif|monospace|cursive|fantasy|math|emoji|fangsong|system-ui|ui-[a-z]+)$/

/**
 * A font list with the framework's letters in it: the families it names, then `--automata-letters` (Noto Sans if a
 * page wipes it), then its own tail from its first generic family (a browser never looks past one), or the device's.
 */
export function fontList(list: string): string {
  const families = list.split(',').map((family) => family.trim())
  const tail = families.findIndex((family) => generic.test(family))
  const named = tail === -1 ? families : families.slice(0, tail)
  const own = tail === -1 ? plain : families.slice(tail).join(', ')
  return [...named, 'var(--automata-letters, "Noto Sans")', own].join(', ')
}

/** A look whose four font lists carry the framework's letters. */
export const withLetters = (look: Look): Look => ({
  ...look,
  fonts: Object.fromEntries(Object.entries(look.fonts).map(([use, list]) => [use, fontList(list)])) as Look['fonts'],
})
