import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { coreKinds } from '@automataframework/core'
import { z } from 'zod'
import { local } from '../../lib/asset-settings.ts'
import type { Command } from '../../lib/command-types.ts'
import { nodeFolder } from '../../lib/node-folder.ts'
import { fail, ok } from '../../lib/result.ts'
import { isSprite, spriteClasses } from '../contract/contract.ts'

const words = z.string().trim().min(1)
const rules = z.union([words, z.array(words)]).optional()
const count = z.coerce.number().int().positive().optional()
const sprite = z.object({
  class: z.enum(spriteClasses),
  id: words.regex(/^[a-zA-Z0-9_][\w-]*$/),
  subject: words.optional(),
  width: count.describe('Pixels per frame across. Defaults to 64.'),
  height: count.describe('Pixels per frame down. Defaults to 64.'),
  cell: count.describe('Width of one drawn pixel in source pixels.'),
  frames: count.describe('Frame count in a single horizontal strip.'),
  must: rules.describe('Required details.'),
  mustNot: rules.describe('Details to avoid.'),
})

export function spritePath(root: string, id: string) {
  const game = coreKinds.manifest.schema.parse(JSON.parse(readFileSync(local(root, 'automata.json'), 'utf8')))
  const row = game.assets.find((asset) => asset.id === id && asset.kind === 'image')
  if (!row) throw Error('List ' + id + ' in the assets of automata.json first.')
  if (row.path.startsWith('intake/') || !/\.png$/i.test(row.path)) throw Error('List a PNG outside intake/.')
  local(root, row.path)
  return row.path
}

function describe(root: string, options: z.infer<typeof sprite>) {
  const { id, class: kind, subject = id, width = 64, height = 64, cell, frames } = options
  const file = spritePath(root, id)
  const deliver = { file: `intake/sprites/${id}.${kind}.png`, format: 'png' }
  const size = { width, height, cell }
  const must = ['pixel art', 'transparent background'].concat(options.must ?? [])
  if (cell) must.push(`draw on a ${cell}x${cell} pixel grid`)
  const mustNot = ['anti-aliasing'].concat(options.mustNot ?? [])
  const budget = { maxColours: 256 }
  const then = [
    `automata asset generate ${id}.${kind} --clearance "\${CLEARANCE:?Set dated CLEARANCE}"`,
    'automata check',
  ]
  const data = {
    format: 1,
    kind: 'assetBrief',
    id,
    class: kind,
    subject,
    deliver,
    size,
    budget,
    must,
    mustNot,
    request: { frames },
    prepare: { file },
    // oxlint-disable-next-line unicorn/no-thenable -- Format 1 stores the next commands under this key.
    then,
  }
  const markdown = [
    `# ${id} (${kind})`,
    subject,
    '## Deliver',
    deliver.file,
    `Prepare as public/${file}.`,
    `Frame size: ${width}×${height} pixels. Frames per row: ${frames ?? 1}. Use at most ${budget.maxColours} colours.`,
    '## Must',
    ...must,
    '## Must not',
    ...mustNot,
    '## Then',
    ...then,
  ].join('\n\n')
  return [markdown, JSON.stringify(data, null, 2)]
}

export function briefCommand(root: string, intake?: Command): Command | undefined {
  if (!intake && !existsSync(join(root, 'public/automata.json'))) return
  return {
    name: 'asset brief',
    tool: 'asset_brief',
    summary: intake?.summary ?? 'Write a Markdown and JSON brief for a listed sprite, icon or tileset.',
    input: intake
      ? intake.input.extend({ ...sprite.shape, class: z.union([sprite.shape.class, intake.input.shape.class!]) })
      : sprite,
    async run(values: z.infer<typeof sprite>, io) {
      try {
        if (intake && !isSprite(values.class)) return intake.run(intake.input.parse(values) as never, io)
        const texts = describe(io.cwd, values)
        const stem = `intake/briefs/${values.id}.${values.class}`
        const paths = [stem + '.md', stem + '.json']
        const folder = nodeFolder(io.cwd)
        await Promise.all(paths.map((path, index) => folder.writeWhole(path, Buffer.from(texts[index] + '\n'))))
        texts.forEach(io.say)
        return ok(paths)
      } catch (error) {
        const message =
          error instanceof Error && !('code' in error) ? error.message : 'Check the manifest and intake folder.'
        return fail([{ file: '', line: 0, message, fix: '' }])
      }
    },
  }
}
