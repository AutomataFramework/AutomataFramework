import { coreKinds, pluralCategories, pluralCategoryNames, type Path, type Problem } from '@automataframework/core'
import { fileOf } from './message-files.ts'

type Messages = ReturnType<typeof coreKinds.messages.schema.parse>
export type LanguageFile = { texts: Messages; lineOf(path: Path): number }
type Text = Messages[string]
const categories: readonly string[] = pluralCategoryNames

function placeholders(lines: string[]) {
  const names = new Set<string>()
  for (const line of lines) {
    for (const [, name] of line.matchAll(/\\[\\{}]|\{(\w+)\}/g)) if (name) names.add(name)
  }
  return names
}

const pluralDeclaration = /^local\s+(\w+)\s*=\s*(\w+)\s*:\s*plural\b/

function inferredCount(text: Text) {
  if (typeof text === 'string') return
  for (const { declarations, match } of text) {
    for (const declaration of declarations ?? []) {
      const local = pluralDeclaration.exec(declaration.trim())
      if (local) return local[2]
    }
    for (const key of Object.keys(match)) {
      const [selector, category] = key.split('=')
      if (selector === 'count' || selector === 'plural' || (key !== 'other' && categories.includes(key))) return 'count'
      if (category && category !== 'other' && categories.includes(category)) return selector
    }
  }
}

function pluralSelectors(count: string, declarations: string[] = []) {
  const selectors = new Set([count])
  for (const declaration of declarations) {
    const local = pluralDeclaration.exec(declaration.trim())
    if (local && local[2] === count) selectors.add(local[1]!)
  }
  return selectors
}

function pluralProblems(
  file: string,
  language: string,
  key: string,
  noted: string | undefined,
  text: Text,
  required: readonly string[],
  lineOf: (path: Path) => number,
) {
  const count = noted ?? inferredCount(text)
  if (!count) return []
  const problems: Problem[] = []
  const forms = new Set<string>()
  const variants = typeof text === 'string' ? [] : text
  const example = variants[0]?.selectors?.[0] ?? count
  for (const [index, { declarations, match, selectors: chosen }] of variants.entries()) {
    const selectors = pluralSelectors(count, declarations)
    if (!noted && Object.keys(match).some((name) => categories.includes(name))) {
      problems.push({
        file,
        line: lineOf([key, index, 'match']),
        message: `The plural "${key}" in "${language}" has a case without a selector.`,
        fix: `Name the selector in each case, for example "${chosen?.[0] ?? count}=other".`,
      })
    }
    if (declarations?.length) {
      const declared = new Set(declarations.map((line) => /^(?:input|local)\s+(\w+)/.exec(line.trim())?.[1]))
      for (const name of placeholders(Object.values(match)))
        if (!declared.has(name))
          problems.push({
            file,
            line: lineOf([key, index, 'match']),
            message: `The text "${key}" in "${language}" uses undeclared {${name}}.`,
            fix: `Declare "input ${name}" or use the declared count {${count}}.`,
          })
    }
    for (const [name, words] of Object.entries(match)) {
      const equals = name.indexOf('=')
      const selector = equals < 0 ? undefined : name.slice(0, equals)
      const category = name.slice(equals + 1)
      const valid =
        selector === undefined
          ? !chosen?.length
          : selectors.has(selector) && (!chosen?.length || chosen.includes(selector))
      if (!valid || !categories.includes(category))
        problems.push({
          file,
          line: lineOf([key, index, 'match', name]),
          message: 'The text "' + key + '" in "' + language + '" has an invalid plural category "' + name + '".',
          fix: `Use "${chosen?.[0] ?? count}=other" with a category from ${categories.join(', ')}.`,
        })
      else if (words) forms.add(category)
    }
  }
  for (const category of required)
    if (!forms.has(category))
      problems.push({
        file,
        line: lineOf([key]),
        message: 'The text "' + key + '" in "' + language + '" needs the plural category "' + category + '".',
        fix: 'Add words for "' + example + '=' + category + '".',
      })
  return problems
}

export function translationProblems(
  area: string,
  languages: readonly string[],
  words: ReadonlyMap<string, LanguageFile>,
  plurals: ReadonlyMap<string, string>,
) {
  const problems: Problem[] = []
  const files = languages.map((language) => {
    const file = fileOf(area, language)
    return { file, language, ...words.get(file), required: pluralCategories(language) }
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
      entry: { file, language, texts, required, lineOf },
      text,
      used,
    } of translations) {
      if (!texts || !lineOf) continue
      if (!text) {
        problems.push({
          file,
          line: 1,
          message: 'The word "' + key + '" is missing.',
          fix: 'Add "' + key + '" to ' + file + ', saying what ' + source.file + ' says.',
        })
        continue
      }
      problems.push(...pluralProblems(file, language, key, count, text, required, lineOf))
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
