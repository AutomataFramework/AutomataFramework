// bun scripts/verify-move.ts scripts/a02.json [base] [head]
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { destinations, groups, rewrite, type ModuleMap } from './module-paths.ts'

const [map, base = 'HEAD^', head = 'HEAD'] = process.argv.slice(2)
const plan: ModuleMap = JSON.parse(readFileSync(map!, 'utf8'))

function sources(revision: string) {
  const names = groups(plan).flatMap(({ source, target }) => [source, target])
  const roots = [...new Set(names)].map((name) => 'packages/' + name + '/src/')
  const files = execFileSync('git', ['ls-tree', '-r', '--name-only', revision, '--', ...roots], { encoding: 'utf8' })
    .trim()
    .split('\n')
  const input = files.map((file) => revision + ':' + file + '\n').join('')
  const blobs = execFileSync('git', ['cat-file', '--batch'], { input, maxBuffer: 64 * 1024 * 1024 })
  const result = new Map<string, string>()
  let offset = 0
  for (const file of files) {
    const end = blobs.indexOf(10, offset)
    const header = blobs.toString('utf8', offset, end).split(' ')
    if (header[1] !== 'blob') throw Error('Cannot read ' + file)
    offset = end + 1
    const size = Number(header[2])
    result.set(file, blobs.toString('utf8', offset, offset + size))
    offset += size + 1
  }
  return result
}

const before = sources(base)
const after = sources(head)
const moves = destinations(plan, [...before.keys()])
if (!moves.size) throw Error('Empty move')
for (const [file, text] of before) {
  const target = moves.get(file) ?? file
  if (after.get(target) !== rewrite(file, text, moves)) throw Error('Unexpected change in ' + target)
  after.delete(target)
}
if (after.size) throw Error('Unexpected sources: ' + [...after.keys()].join(', '))
console.log('Verified ' + moves.size + ' moves and all ' + before.size + ' source files against ' + base)
