import { coreKinds, pluralCategories, pluralCategoryNames, type Problem } from '@automataframework/core'
import { fileOf } from './message-files.ts'

export type Messages = ReturnType<typeof coreKinds.messages.schema.parse>
type Text = Messages[string]
const categories: readonly string[] = pluralCategoryNames

function placeholders(lines: string[]) {
  const names = new Set<string>()
  for (const line of lines) {
    for (const [, name] of line.matchAll(/\\[\\{}]|\{(\w+)\}/g)) if (name) names.add(name)
  }
  return names
}

function pluralSelectors(count: string, declarations: string[] = []) {
  const selectors = new Set([count])
  for (const declaration of declarations) {
    const local = /^local\s+(\w+)\s*=\s*(\w+)\s*:\s*plural\b/.exec(declaration.trim())
    if (local && local[2] === count) selectors.add(local[1]!)
  }
  return selectors
}

function pluralProblems(
  file: string,
  language: string,
  key: string,
  count: string,
  text: Text,
  required: readonly string[],
) {
  const problems: Problem[] = []
  const forms = new Set<string>()
  for (const { declarations, match } of typeof text === 'string' ? [] : text) {
    const selectors = pluralSelectors(count, declarations)
    for (const [name, words] of Object.entries(match)) {
      const equals = name.indexOf('=')
      const category = equals >= 0 && selectors.has(name.slice(0, equals)) ? name.slice(equals + 1) : name
      if (!categories.includes(category))
        problems.push({
          file,
          line: 1,
          message: 'The text "' + key + '" in "' + language + '" has an invalid plural category "' + name + '".',
          fix: 'Choose one of ' + categories.join(', ') + '.',
        })
      else if (words) forms.add(category)
    }
  }
  for (const category of required)
    if (!forms.has(category))
      problems.push({
        file,
        line: 1,
        message: 'The text "' + key + '" in "' + language + '" needs the plural category "' + category + '".',
        fix: 'Add words for "' + count + '=' + category + '".',
      })
  return problems
}

export function translationProblems(
  area: string,
  languages: readonly string[],
  words: ReadonlyMap<string, Messages>,
  plurals: ReadonlyMap<string, string>,
) {
  const problems: Problem[] = []
  const files = languages.map((language) => {
    const file = fileOf(area, language)
    return { file, language, texts: words.get(file), required: pluralCategories(language) }
  })
  const keys = new Set(files.flatMap(({ texts }) => Object.keys(texts ?? {})).filter((key) => !key.startsWith('$')))
  for (const key of keys) {
    const source = files.find(({ texts }) => texts && Object.hasOwn(texts, key))!
    const translations = files.map((entry) => {
      const text = entry.texts && Object.hasOwn(entry.texts, key) ? entry.texts[key] : undefined
      const lines = typeof text === 'string' ? [text] : (text ?? []).flatMap(({ match }) => Object.values(match))
      return { entry, text: lines.some(Boolean) ? text : undefined, used: placeholders(lines) }
    })
    const names = new Set(translations.flatMap(({ used }) => [...used]))
    const count = plurals.get(key)
    for (const {
      entry: { file, language, texts, required },
      text,
      used,
    } of translations) {
      if (!texts) continue
      if (!text) {
        problems.push({
          file,
          line: 1,
          message: 'The word "' + key + '" is missing.',
          fix: 'Add "' + key + '" to ' + file + ', saying what ' + source.file + ' says.',
        })
        continue
      }
      if (count) problems.push(...pluralProblems(file, language, key, count, text, required))
      for (const name of names)
        if (!used.has(name))
          problems.push({
            file,
            line: 1,
            message: 'The text "' + key + '" in "' + language + '" is missing {' + name + '}.',
            fix: 'Use the same placeholders in every language.',
          })
    }
  }
  return problems
}
