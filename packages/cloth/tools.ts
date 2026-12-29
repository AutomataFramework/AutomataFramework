import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { checkPath, schemaFromJson } from '@automataframework/core'
import { readGlb } from '@automataframework/3d/scene'
import type { FigureCloth } from '@automataframework/3d'

type Input = { key: string; path?: readonly (string | number)[] }

function baked(file: string) {
  const result = readGlb(file, readFileSync(file))
  if (!result.ok) throw Error(result.problems[0]!.message)
  const extras = result.value.source.extras as { automataCloth?: FigureCloth['particles'] } | undefined
  const particles = extras?.automataCloth ?? []
  const parents = new Set(particles.flatMap((item) => (item.kind === 'spring' && !item.pinned ? [item.parent] : [])))
  return particles.flatMap((item, index) => {
    if (item.kind !== 'spring' || item.pinned || parents.has(index) || item.region === 'hair') return []
    const chain = [index]
    let node = item
    while (!node.pinned && node.parent >= 0) {
      const previous = particles[node.parent]
      if (previous?.kind !== 'spring' || node.parent >= chain[0]!) throw Error('Invalid spring parent.')
      chain.unshift(node.parent)
      node = previous
    }
    return [{ region: item.region, chain }]
  })
}

export default {
  name: 'cloth',
  commands: [
    {
      name: 'cloth-chains',
      tool: 'cloth_chains',
      summary: 'List the baked spring chains of each figure wearing an outfit.',
      input: schemaFromJson<Input>({
        type: 'object',
        required: ['key'],
        properties: {
          key: { type: 'string' },
          path: { type: 'array', items: { anyOf: [{ type: 'integer' }, { type: 'string' }] } },
        },
        additionalProperties: false,
      }),
      async run({ key }: Input, context: { folder: string; say(line: string): void }) {
        const file = (name: string) => join(context.folder, 'public', checkPath(name))
        const read = (name: string) => JSON.parse(readFileSync(file(name), 'utf8'))
        const outfit = read(key)
        if (outfit.kind !== 'outfit3D') throw Error('Choose an outfit3D file.')
        const entries: { kind: string; id: string; path: string }[] = read('automata.json').content
        const data = entries.flatMap((entry) => {
          if (entry.kind !== 'appearance3D' || read(entry.path).outfit !== outfit.id) return []
          const model = file('built/' + entry.id + '.glb')
          if (!existsSync(model)) {
            context.say('Build the figure for ' + entry.id + ' to list its spring chains.')
            return []
          }
          return baked(model).map(({ chain, region }) => ({ appearance: entry.id, chain, region }))
        })
        for (const item of data) context.say(JSON.stringify(item))
        return { ok: true, data }
      },
    },
  ],
}
