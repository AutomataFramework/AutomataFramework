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
    list.some((item) => typeof item !== 'string' || !/^[a-z0-9-]+$/.test(item)) ||
    new Set(list).size !== list.length
  )
    throw Error('Invalid module order in ' + file)
  return list
}

export function status(name: string, lines: number) {
  // A-05c splits the game loop from runtime setup once the new schedules exist.
  if (lines > 700 && name !== 'core/runtime') return 'fail'
  return lines > 500 ? 'warn' : 'ok'
}

function owner(name: string, file: string, order: string[] | undefined) {
  const [first, second] = file.split('/')
  if (!second) return 'entries'
  if (order) {
    if (!order.includes(first!)) throw Error('Unlisted module ' + name + '/' + first)
    return first
  }
  // Count the domains that still share a folder until A-03 and A-05 move them.
  if (name === 'core' && second === 'game') return 'runtime'
  if (name === 'core' && second === 'content') return file.endsWith('/load.ts') ? 'content' : 'kinds'
  if (name === 'art' && file.startsWith('pixels/unfake/'))
    return /\/(pixel|edge-detect)\.js$/.test(file) ? 'pixel-edges' : 'pixel-maths'
  if (name === 'tools' && second === 'commands')
    return /\/(play|record|replay|shot|smooth)\.ts$/.test(file) ? 'play-commands' : 'commands'
  if (name === 'tools' && second === 'check') {
    if (/\/(words|player-words|players|skills)\.ts$/.test(file)) return 'check-words'
    if (/\/(bake|models|shapes|physics|worlds)\.ts$/.test(file)) return 'check-models'
    if (/\/(contrast|home-screen|hud|layout|shell|start)\.ts$/.test(file)) return 'check-look'
    return 'check-content'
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
      const part = path.startsWith('src/') ? owner(name, path.slice(4), order) : path.split('/')[0]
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
