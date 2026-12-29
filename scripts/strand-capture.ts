import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { bundle } from '../tests/lib/bundle.ts'
import { type Manifest } from '@automataframework/core'
import { motionRecipe } from '../tests/lib/motion-fit.ts'
import { authorFigure } from '../packages/characters/src/author.ts'
import { files } from '../packages/characters/tests/files.ts'

export { frames, seed, takes } from '../packages/cloth/tests/motion-log.ts'
export type { Journey } from '../packages/cloth/tests/motion-page.ts'

export async function prepareStrandCapture(variants: boolean) {
  const data = new Map<string, Buffer>()
  const content: Manifest['content'] = []
  const assets: Manifest['assets'] = []
  function model(id: string, bytes: Uint8Array) {
    const path = id + '.glb'
    assets.push({ id, path, kind: 'model3D', role: 'figure' })
    data.set(path, Buffer.from(bytes))
    return id
  }
  for (const id of variants ? ['keeper', 'watchman', 'hat', 'skirt', 'straight'] : ['keeper', 'watchman']) {
    const recipe = motionRecipe(id)
    // Author in sequence to keep just one fitting in memory.
    // oxlint-disable-next-line no-await-in-loop
    const made = await authorFigure(recipe.base, recipe, files)
    if (!made.ok) throw Error(made.problems[0]!.message)
    const body = model(id + '-body', made.value.bytes)
    const clips = ['walk', 'run'].map((name) => {
      const key = recipe.base + '-' + name
      if (!data.has(key + '.glb'))
        model(
          key,
          readFileSync(new URL('../packages/base-figures/clips/' + recipe.base + '/' + name + '.glb', import.meta.url)),
        )
      return { id: name, name, clip: name, model: key }
    })
    content.push({ id, kind: 'figure3D', path: id + '.json' })
    data.set(id + '.json', Buffer.from(JSON.stringify({ format: 2, kind: 'figure3D', id, model: body, clips })))
  }
  data.set('cast.json', Buffer.from(JSON.stringify({ content, assets })))
  const script = await bundle(join(import.meta.dirname, '../packages/cloth/tests/motion-page.ts'))
  return { files: data, script }
}
