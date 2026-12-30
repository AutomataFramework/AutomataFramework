// Aim for 400 to 500 lines per domain. Smaller domains need no padding.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { parseSync } from 'rolldown/utils'

export function modules(root: string, name: string): string[] | undefined {
  const file = join(root, 'packages', name, 'modules.json')
  if (!existsSync(file)) return
  const list: unknown = JSON.parse(readFileSync(file, 'utf8'))
  if (
    !Array.isArray(list) ||
    !list.length ||
    list.some((item) => typeof item !== 'string' || !/^[a-z0-9-]+(?:\/[a-z0-9-]+)*$/.test(item)) ||
    new Set(list).size !== list.length
  )
    throw Error('Invalid module order in ' + file)
  return list
}

const defaults = { warn: 500, fail: 700 }
const ceilings: Record<string, typeof defaults> = { cloth: { warn: 350, fail: 400 } }

function ceiling(name: string) {
  return ceilings[name.split('/')[0]!] ?? defaults
}

export function status(name: string, lines: number) {
  if (name.endsWith(')')) return 'separate'
  const { warn, fail } = ceiling(name)
  if (lines > fail) return 'fail'
  return lines > warn ? 'warn' : 'ok'
}

export function moduleName(file: string, order?: string[]) {
  const parts = file.split('/')
  for (let length = parts.length - 1; length > 1; length--) {
    const folder = parts.slice(0, length).join('/')
    if (order?.includes(folder)) return folder
  }
  return parts[0]!
}

function owner(name: string, file: string, order: string[] | undefined) {
  const [first, second] = file.split('/')
  if (!second) return 'entries'
  if (order) {
    const part = moduleName(file, order)
    if (!order.includes(part)) throw Error('Unlisted module ' + name + '/' + part)
    return part
  }
  return first === 'features' ? second : first
}

type Range = { start: number; end: number }

export function scriptRanges(file: string, text: string): Range[] {
  if (!file.endsWith('.svelte')) return [{ start: 0, end: text.length }]
  // Use the shell's compiler so markup, styles and quoted script tags stay outside the lexer.
  const { parse } = createRequire(new URL('../packages/shell/package.json', import.meta.url))('svelte/compiler')
  const component = parse(text, { modern: true })
  return [component.module, component.instance].flatMap((script) => (script ? [script.content] : []))
}

export function sourceLines(file: string, text: string) {
  const lines = text.split('\n')
  if (text.endsWith('\n')) lines.pop()
  if (!/\.(ts|js|svelte)$/.test(file) || !text.includes('/**')) return lines.length

  const docs: Range[] = []
  for (const { start, end } of scriptRanges(file, text)) {
    const source = text.slice(start, end)
    const { comments } = parseSync(file.endsWith('.svelte') ? file + '.ts' : file, source)
    for (const comment of comments) {
      if (
        comment.type === 'Block' &&
        comment.value.startsWith('*') &&
        source.slice(comment.end - 2, comment.end) === '*/'
      )
        docs.push({ start: start + comment.start, end: start + comment.end })
    }
  }
  docs.sort((left, right) => left.start - right.start)
  let offset = 0
  let index = 0
  return lines.filter((line) => {
    const start = offset
    const end = start + line.length
    offset = end + 1
    let cursor = start
    let covered = false
    let other = ''
    for (let doc = docs[index]; doc && doc.start < end; doc = docs[++index]) {
      covered = true
      other += text.slice(cursor, doc.start)
      cursor = doc.end
      if (cursor > end) break
    }
    return !covered || !!(other + text.slice(cursor, end)).trim()
  }).length
}

export function counts(root: string) {
  const totals = new Map<string, number>()
  for (const name of readdirSync(join(root, 'packages'))) {
    const folder = join(root, 'packages', name)
    const order = modules(root, name)
    const pattern = name === 'create-automata' ? '{src,template,template-3d}' : name === 'examples-3d' ? '*/src' : 'src'
    for (const entry of new Bun.Glob(pattern + '/**/*.{ts,svelte,js,json,html,yml,css}').scanSync({ cwd: folder })) {
      const path = entry.replaceAll('\\', '/')
      if (/(^|\/)(dist|node_modules)\//.test(path)) continue
      // A starter's content files are a part of their own, beside its code.
      const library = /(?:^|\/)vendor\/([^/]+)\//.exec(path)?.[1]
      const part =
        library ??
        (path.startsWith('src/') ? owner(name, path.slice(4), order) : /^[^/]+(\/public(?=\/))?/.exec(path)![0])
      const separate = library
        ? ' (vendor)'
        : path.endsWith('.css')
          ? ' (CSS)'
          : /(^|[/.])generated[/.]/.test(path)
            ? ' (generated)'
            : ''
      const key = name + '/' + part + separate
      const text = readFileSync(join(folder, path), 'utf8')
      const lines = sourceLines(path, text)
      totals.set(key, (totals.get(key) ?? 0) + lines)
    }
  }
  return [...totals]
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(([name, lines]) => ({ name, lines, status: status(name, lines) }))
}

if (import.meta.main) {
  for (const row of counts(process.argv[2] ?? process.cwd())) {
    const { warn, fail } = ceiling(row.name)
    const report = row.name.padEnd(35) + ' ' + String(row.lines).padStart(6)
    if (row.status === 'separate') console.log(report)
    else console.log(report + ' of ' + fail)
    if (row.status === 'warn') console.warn(row.name + ' exceeds ' + warn + ' lines')
    if (row.status === 'fail') {
      console.error(row.name + ' exceeds ' + fail + ' lines')
      process.exitCode = 1
    }
  }
}
