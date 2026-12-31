import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Plugin } from 'vite'

const prefix = '\0automata-shell-pack:'
const translated = /^@automataframework\/shell\/messages\/(es|pt|ja|zh|ko)\.json$/

function readMessages(language: string): Record<string, unknown> {
  const path = createRequire(import.meta.url).resolve(`@automataframework/shell/messages/${language}.json`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

function messageKeys(language: string, pack: Record<string, unknown>) {
  const keys = Object.keys(pack).filter((key) => key !== '$schema')
  for (const key of keys)
    if (typeof pack[key] !== 'string') throw Error(`${language}.json message "${key}" must be a string`)
  return keys
}

export function compactShellMessages(read = readMessages) {
  let englishKeys: Set<string> | undefined
  return {
    name: 'automata-shell-packs',
    apply: 'build',
    enforce: 'pre',
    resolveId(source: string, importer: string | undefined) {
      if (!importer || !/[/\\]words[/\\](built-in|files)\.ts$/.test(importer)) return
      const language = translated.exec(source)?.[1]
      if (language) return prefix + language
    },
    load(id: string) {
      if (!id.startsWith(prefix)) return
      const language = id.slice(prefix.length)
      englishKeys ??= new Set(messageKeys('en', read('en')))
      const pack = read(language)
      const keys = messageKeys(language, pack)
      for (const key of englishKeys)
        if (!Object.hasOwn(pack, key)) throw Error(`${language}.json is missing the English message "${key}"`)
      for (const key of keys) if (!englishKeys.has(key)) throw Error(`${language}.json has an extra message "${key}"`)
      return `export default ${JSON.stringify(Array.from(englishKeys, (key) => pack[key]))}`
    },
  } satisfies Plugin
}
