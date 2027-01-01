import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseSync, Visitor } from 'rolldown/utils'
import { lookNotes } from '../../packages/3d/src/look/notes.ts'

const files = (pattern: string) =>
  execFileSync('git', ['ls-files', '-z', pattern], { encoding: 'utf8' }).split('\0').filter(Boolean)

export function lookFiles() {
  return files('*.json').flatMap((path) => {
    const text = readFileSync(path, 'utf8')
    if (!text.includes('"look3D"')) return []
    const raw = JSON.parse(text)
    return raw?.kind === 'look3D' ? [{ path, raw }] : []
  })
}

function switches(path: string) {
  const text = readFileSync(path, 'utf8')
  if (!/setLook3D|lookSettings/.test(text)) return
  const { program, errors } = parseSync(path, text)
  if (errors.length) throw Error(path + ': ' + errors[0]!.message)
  new Visitor({
    CallExpression(node) {
      const name = text.slice(node.callee.start, node.callee.end).split('.').at(-1)
      if (name !== 'setLook3D' && name !== 'lookSettings') return
      const change = node.arguments[name === 'lookSettings' ? 1 : 0]
      if (!change || !/\blighting\b/.test(text.slice(change.start, change.end))) return
      const line = text.slice(0, node.start).split('\n').length
      console.log(path + ':' + line, text.slice(node.start, node.end))
    },
  }).visit(program)
}

if (import.meta.main) {
  const looks = lookFiles()
  for (const { path, raw } of looks) for (const note of lookNotes(raw)) console.log(path, note)
  console.log(looks.length, 'look files checked. Lighting switches follow.')
  for (const path of files('*.ts')) switches(path)
}
