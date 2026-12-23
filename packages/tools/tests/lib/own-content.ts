import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const level = {
  format: 1,
  id: 'level',
  kind: 'level',
  goals: [
    [260, 20],
    [260, 140],
  ],
}
const levelKind = {
  description: 'A level: where its goals are.',
  type: 'object',
  additionalProperties: false,
  required: ['goals'],
  properties: {
    goals: {
      type: 'array',
      minItems: 1,
      items: { type: 'array', minItems: 2, maxItems: 2, items: { type: 'number', minimum: 0, examples: [260] } },
    },
  },
}

/** Gives a game a kind of its own, called `level`, and one file of that kind. */
export function withLevels(dir: string): string {
  const write = (path: string, value: unknown) =>
    writeFileSync(join(dir, 'public', path), JSON.stringify(value, null, 2))
  const manifest = JSON.parse(readFileSync(join(dir, 'public/automata.json'), 'utf8'))
  mkdirSync(join(dir, 'public/content/kinds'), { recursive: true })
  write('content/kinds/level.json', levelKind)
  write('content/level.json', level)
  write('automata.json', {
    ...manifest,
    kinds: [{ kind: 'level', path: 'content/kinds/level.json' }],
    content: [{ id: 'level', kind: 'level', path: 'content/level.json' }, ...manifest.content],
  })
  return dir
}

/** Takes the starter's scene out of a game, so that a test may call a file of its own `yard`. */
export function withoutScene(dir: string): string {
  const path = join(dir, 'public/automata.json')
  const manifest = JSON.parse(readFileSync(path, 'utf8'))
  manifest.content = manifest.content.filter(({ kind }: { kind: string }) => kind !== 'scene2D')
  writeFileSync(path, JSON.stringify(manifest, null, 2))
  return dir
}
