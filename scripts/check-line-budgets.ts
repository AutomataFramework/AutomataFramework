// Aim for 400 to 500 lines per domain. Smaller domains need no padding.
import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'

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

export function status(_name: string, lines: number) {
  if (lines > 700) return 'fail'
  return lines > 500 ? 'warn' : 'ok'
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
    if (name === 'art' && file.startsWith('pixels/unfake/'))
      return /\/(pixel|edge-detect)\.js$/.test(file) ? 'pixel-edges' : 'pixel-maths'
    return part
  }
  return first === 'features' ? second : first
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
      const part = path.startsWith('src/')
        ? owner(name, path.slice(4), order)
        : /^[^/]+(\/public(?=\/))?/.exec(path)![0]
      const separate = path.endsWith('.css') ? ' (CSS)' : /(^|[/.])generated[/.]/.test(path) ? ' (generated)' : ''
      const key = name + '/' + part + separate
      const text = readFileSync(join(folder, path), 'utf8')
      const lines = text.split('\n').length - Number(text.endsWith('\n'))
      totals.set(key, (totals.get(key) ?? 0) + lines)
    }
  }
  return [...totals]
    .toSorted(([left], [right]) => left.localeCompare(right))
    .map(([name, lines]) => ({ name, lines, status: name.endsWith(')') ? 'separate' : status(name, lines) }))
}

if (import.meta.main) {
  for (const row of counts(process.argv[2] ?? process.cwd())) {
    const report = row.name.padEnd(35) + ' ' + String(row.lines).padStart(6)
    if (row.status === 'separate') console.log(report)
    else console.log(report + ' of 700')
    if (row.status === 'warn') console.warn(row.name + ' exceeds 500 lines')
    if (row.status === 'fail') {
      console.error(row.name + ' exceeds 700 lines')
      process.exitCode = 1
    }
  }
}
