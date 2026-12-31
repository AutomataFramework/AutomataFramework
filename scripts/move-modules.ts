// bun scripts/move-modules.ts scripts/a02.json
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { destinations, groups, rewrite, type ModuleMap } from './module-paths.ts'

const plan: ModuleMap = JSON.parse(readFileSync(process.argv[2]!, 'utf8'))
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' }).split('\0').filter(Boolean)
const moves = destinations(plan, files)
const edits = new Map<string, string>()
for (const file of files) {
  if (!/\.(ts|svelte|css|js)$/.test(file) || file.includes('/vendor/') || file.includes('/compiled/')) continue
  const before = readFileSync(file, 'utf8')
  const after = rewrite(file, before, moves)
  if (before !== after) edits.set(moves.get(file) ?? file, after)
}
for (const target of moves.values()) if (existsSync(target)) throw Error('Already exists ' + target)
for (const [file, target] of moves) {
  mkdirSync(dirname(target), { recursive: true })
  execFileSync('git', ['mv', file, target])
}
for (const [file, after] of edits) writeFileSync(file, after)
for (const { target, entry, modules, rename } of groups(plan)) {
  const file = 'packages/' + target + '/modules.json'
  const order: string[] = entry || rename ? JSON.parse(readFileSync(file, 'utf8')) : []
  if (rename) {
    const names = new Map(Object.entries(modules).map(([name, [origin]]) => [origin, name]))
    for (const [index, name] of order.entries()) order[index] = names.get(name) ?? name
  } else order.push(...Object.keys(modules).map((name) => (entry ? entry + '/' : '') + name))
  writeFileSync(file, JSON.stringify(order, null, 2) + '\n')
  execFileSync('bun', ['fmt', file])
}
console.log('Moved ' + moves.size + ' files. Review non-import paths before staging.')
