import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import type { Plugin } from 'vite'

const prefix = '\0automata-shell-pack:'
const translated = /^@automataframework\/shell\/messages\/(es|pt|ja|zh|ko)\.json$/

function readMessages(language: string): Record<string, string> {
  const path = createRequire(import.meta.url).resolve(`@automataframework/shell/messages/${language}.json`)
  return JSON.parse(readFileSync(path, 'utf8'))
}

export function compactShellMessages(read = readMessages) {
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
      const english = read('en')
      const pack = read(language)
      const keys = Object.keys(english).filter((key) => key !== '$schema')
      const missing = keys.find((key) => !Object.hasOwn(pack, key))
      const extra = Object.keys(pack).find((key) => key !== '$schema' && !Object.hasOwn(english, key))
      if (missing !== undefined) throw Error(`${language}.json is missing the English message "${missing}"`)
      if (extra !== undefined) throw Error(`${language}.json has an extra message "${extra}"`)
      return `export default ${JSON.stringify(keys.map((key) => pack[key]))}`
    },
  } satisfies Plugin
}
