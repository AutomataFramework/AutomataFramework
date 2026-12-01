import { TomlError, parse } from 'smol-toml'
import type { Parsed, Path } from './locate.ts'

const escape = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Reads TOML into the same shape as `parseJson`, so a mistake in a `.toml` file names its line too. smol-toml does
 * not say where each value is, so `lineOf` finds the line by the key's name, after its parent's line.
 */
export function parseToml(text: string): Parsed {
  let value: unknown
  try {
    value = parse(text)
  } catch (error) {
    if (!(error instanceof TomlError)) throw error
    const what = (error.message.split('\n')[0] ?? '').replace(/^[^:]*: /, '')
    return { ok: false, line: error.line, message: `I did not understand this (${what})` }
  }
  const lines = text.split('\n')
  const find = (from: number, test: RegExp): number => {
    for (let n = from; n < lines.length; n += 1) if (test.test(lines[n] ?? '')) return n
    return -1
  }
  return {
    ok: true,
    value,
    lineOf(path: Path) {
      let at = 0
      let parent = ''
      for (const part of path) {
        if (typeof part === 'number') {
          // The nth `[[parent]]` table, or else the list's own line.
          const header = new RegExp(`^\\s*\\[\\[\\s*${escape(parent)}\\s*\\]\\]`)
          let found = at
          for (let n = 0; n <= part && found !== -1; n += 1) found = find(n === 0 ? at : found + 1, header)
          if (found !== -1) at = found
          continue
        }
        const key = new RegExp(`^\\s*(\\[\\[?\\s*)?([\\w"-]+\\.)*"?${escape(part)}"?\\s*(\\]\\]?|=|\\.)`)
        const found = find(at, key)
        if (found === -1) break
        at = found
        parent = parent === '' ? part : `${parent}.${part}`
      }
      return at + 1
    },
  }
}
