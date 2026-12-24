import { coreKinds, pluralCategories, pluralCategoryNames, type Problem } from '@automataframework/core'
import { fileOf } from './message-files.ts'

export type Messages = ReturnType<typeof coreKinds.messages.schema.parse>
type Text = Messages[string]
const categories: readonly string[] = pluralCategoryNames

function placeholders(text: Text) {
  const lines = typeof text === 'string' ? [text] : text.flatMap(({ match }) => Object.values(match))
  return new Set(lines.flatMap((line) => Array.from(line.matchAll(/\{([\w]+)\}/g), (match) => match[1]!)))
}

function pluralProblems(
  file: string,
  language: string,
  key: string,
  count: string,
  text: Text | undefined,
  required: readonly string[],
) {
  const problems: Problem[] = []
  const forms = new Set<string>()
  const prefix = count + '='
  for (const { match } of typeof text === 'string' ? [] : (text ?? [])) {
    for (const [name, words] of Object.entries(match)) {
      const category = name.startsWith(prefix) ? name.slice(prefix.length) : name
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
        fix: 'Add words for "' + prefix + category + '".',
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
      return { entry, text, used: placeholders(text ?? '') }
    })
    const names = new Set(translations.flatMap(({ used }) => [...used]))
    const count = plurals.get(key)
    for (const {
      entry: { file, language, texts, required },
      text,
      used,
    } of translations) {
      if (count) problems.push(...pluralProblems(file, language, key, count, text, required))
      if (!texts) continue
      if (!text || !text.length) {
        problems.push({
          file,
          line: 1,
          message: 'The word "' + key + '" is missing.',
          fix: 'Add "' + key + '" to ' + file + ', saying what ' + source.file + ' says.',
        })
        continue
      }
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
