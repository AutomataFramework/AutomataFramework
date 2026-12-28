import type { Module, Problem } from '@automataframework/core'
import { sourceFiles, type CodeFile } from '../lib/code-files.ts'
import { extensionFolder } from '../extensions/discover.ts'
import type { Enabled } from '../extensions/index-source.ts'

function literal(token: string | undefined) {
  if (!token || !/^['"`]/.test(token) || token.includes('${')) return undefined
  return token.slice(1, -1)
}

// A simulation expression may contain commas, as in monitor(simulations.get(a, b), ...).
function secondArgument(tokens: RegExpExecArray[], start: number) {
  let depth = 0
  for (let index = start; index < tokens.length; index++) {
    const word = tokens[index]![0]
    if (!depth && word === ',') return index + 1
    if ('([{'.includes(word)) depth++
    if (')]}'.includes(word) && --depth < 0) break
  }
  return undefined
}

function calls({ file, lines }: CodeFile, channels: Set<string>, fix: string) {
  const source = lines.join('\n')
  if (!source.includes('monitor')) return []
  const problems: Problem[] = []
  const pattern = /\/\/[^\n]*|\/\*[\s\S]*?\*\/|(['"`])(?:\\[\s\S]|(?!\1)[^\\])*\1|[\w$]+|[^\s]/g
  const tokens = [...source.matchAll(pattern)].filter(([word]) => !word.startsWith('//') && !word.startsWith('/*'))
  const at = (index: number) => tokens[index]?.[0]
  const names = new Set(['monitor'])
  const constants = new Map<string, string>()
  for (const [index, token] of tokens.entries()) {
    const word = token[0]
    if (word === 'monitor' && at(index + 1) === 'as') names.add(at(index + 2)!)
    if (word === 'const' && at(index + 2) === '=') {
      const value = literal(at(index + 3))
      if (value !== undefined) constants.set(at(index + 1)!, value)
    }
    if (!names.has(word) || at(index - 1) === '.' || at(index + 1) !== '(') continue
    const argument = secondArgument(tokens, index + 2)
    if (argument === undefined || at(argument + 1) !== ',') continue
    const key = at(argument)!
    const id = literal(key) ?? constants.get(key)
    if (id === undefined || channels.has(id)) continue
    const line = source.slice(0, token.index).split('\n').length
    problems.push({ file, line, message: 'Undeclared monitor "' + id + '".', fix })
  }
  return problems
}

export function monitorProblems(cwd: string, on: Enabled, code: CodeFile[], modules: readonly Module[] = []) {
  const problems: Problem[] = []
  const declared = new Set(modules.flatMap((module) => module.monitors?.map(({ id }) => id) ?? []))
  for (const [key, entry] of on) {
    const channels = new Set(entry.monitors?.map(({ id }) => id))
    for (const channel of channels) declared.add(channel)
    const root = extensionFolder(cwd, key)
    const fix = 'List this channel in monitors in ' + entry.id + '/extension.json as ' + entry.id + ':<name>.'
    for (const file of sourceFiles(cwd, root)) problems.push(...calls(file, channels, fix))
  }
  const fix = 'Declare this channel in developModule({ monitors }) or enable the extension that lists it.'
  for (const file of code) problems.push(...calls(file, declared, fix))
  return problems
}
