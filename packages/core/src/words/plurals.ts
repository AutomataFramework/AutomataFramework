const categories = ['zero', 'one', 'two', 'few', 'many', 'other'] as const
/** The six plural categories of CLDR, the shared language data of browsers and Node. */
export type PluralCategory = (typeof categories)[number]

/**
 * The categories that a language needs: `other`, and each one that a whole number from 0 to 199 selects. The list that
 * `Intl` itself gives follows its version: only some hold `many` for French, where it stands for a million.
 */
export function pluralCategories(language: string): readonly PluralCategory[] {
  // For a language that it does not know, `Intl` would use the rules of the machine's own.
  if (Intl.PluralRules.supportedLocalesOf(language).length === 0) return ['other']
  const rules = new Intl.PluralRules(language)
  const selected = new Set<string>(Array.from({ length: 200 }, (_, count) => rules.select(count)))
  return categories.filter((category) => category === 'other' || selected.has(category))
}
