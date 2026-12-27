/** Lists the names of plural forms. */
export const pluralCategoryNames = Object.freeze(['zero', 'one', 'two', 'few', 'many', 'other'] as const)
/** The six plural categories of CLDR, the shared language data of browsers and Node. */
export type PluralCategory = (typeof pluralCategoryNames)[number]

/** Whether `Intl` has the rules of a language. It throws for a name that is no language tag, such as `en_US`. */
function hasRules(language: string): boolean {
  try {
    return Intl.PluralRules.supportedLocalesOf(language).length > 0
  } catch {
    return false
  }
}

/**
 * The categories that a language needs: `other`, and each one that a whole number from 0 to 199 selects. The list that
 * `Intl` itself gives follows its version: only some hold `many` for French, where it stands for a million.
 * @param language - Language tag whose plural rules to inspect.
 */
export function pluralCategories(language: string): readonly PluralCategory[] {
  // For a language that it does not know, `Intl` would use the rules of the machine's own.
  if (!hasRules(language)) return ['other']
  const rules = new Intl.PluralRules(language)
  const selected = new Set<string>(Array.from({ length: 200 }, (_, count) => rules.select(count)))
  return pluralCategoryNames.filter((category) => category === 'other' || selected.has(category))
}
