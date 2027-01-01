import { parseJson, type Problem } from '@automataframework/core'
import type { Loaded } from '../../check-words/words.ts'

type Link = { id: string; nextPass?: string; file: string; line: number }

export function passProblems(files: readonly Loaded[]) {
  const materials = new Map<string, Link>()
  for (const { kind, value, path, text } of files) {
    if (kind !== 'material3D') continue
    const material = value as Pick<Link, 'id' | 'nextPass'>
    const parsed = parseJson(text)
    const line = parsed.ok ? parsed.lineOf([material.nextPass ? 'nextPass' : 'id']) : 1
    materials.set(material.id, { ...material, file: path, line })
  }
  const problems: Problem[] = []
  const reported = new Set<string>()
  for (const start of materials.values()) {
    const chain = [start]
    let current = start
    while (current.nextPass) {
      const next = materials.get(current.nextPass)
      if (!next) {
        if (!reported.has(current.id)) {
          reported.add(current.id)
          problems.push({
            file: current.file,
            line: current.line,
            message: 'Missing material3D "' + current.nextPass + '" in nextPass.',
            fix: 'Name an existing material or remove nextPass.',
          })
        }
        break
      }
      const cycle = chain.indexOf(next)
      chain.push(next)
      if (cycle >= 0 || chain.length > 4) {
        const involved = cycle >= 0 ? chain.slice(cycle) : chain
        const key = involved
          .slice(0, -1)
          .map((item) => item.id)
          .toSorted()
          .join('/')
        if (reported.has(key)) break
        reported.add(key)
        const { file, line } = involved[0]!
        const names = involved.map((item) => item.file + ':' + item.line).join(' -> ')
        problems.push({
          file,
          line,
          message: (cycle >= 0 ? 'nextPass cycle: ' : 'More than three nextPass links: ') + names,
          fix: 'End the chain after at most three links without revisiting a material.',
        })
        break
      }
      current = next
    }
  }
  return problems
}
