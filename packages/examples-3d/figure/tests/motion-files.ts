import { readFileSync } from 'node:fs'
import { readContent, type Manifest } from '@automataframework/core'
import { appearance, authorFigure, outfit } from '../../../characters/src/author.ts'
import { files } from '../../../characters/tests/files.ts'

export async function motionFiles(variants: boolean) {
  const data = new Map<string, Buffer>()
  const content: Manifest['content'] = []
  const assets: Manifest['assets'] = []
  function model(id: string, bytes: Uint8Array) {
    const path = id + '.glb'
    assets.push({ id, path, kind: 'model3D', role: 'figure' })
    data.set(path, Buffer.from(bytes))
    return id
  }
  const separates = new URL('../../../characters/tests/fixtures/outfits/separates.json', import.meta.url)
  const result = readContent(outfit, JSON.parse(readFileSync(separates, 'utf8')), { file: 'separates.json' })
  if (!result.ok) throw Error(result.problems[0]!.message)
  const garments = result.value.garments
  for (const id of variants ? ['keeper', 'watchman', 'hat', 'skirt', 'straight'] : ['keeper', 'watchman']) {
    const source = id === 'watchman' ? id : 'keeper'
    const path = new URL('../public/content/' + source + '.json', import.meta.url)
    const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
    if (id === 'hat')
      recipe.outfit = [
        ...recipe.outfit.filter((item) => item.slot === 'coat'),
        ...garments.filter((item) => item.slot === 'hat'),
      ]
    if (id === 'skirt')
      recipe.outfit = [
        ...recipe.outfit.filter((item) => item.id === 'knit'),
        ...garments.filter((item) => item.slot === 'skirt'),
      ]
    if (id === 'straight') Object.assign(recipe.hair, { wave: 0, flick: 0, sweep: 0, shag: 0 })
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
          readFileSync(new URL('../../../base-figures/clips/' + recipe.base + '/' + name + '.glb', import.meta.url)),
        )
      return { id: name, name, clip: name, model: key }
    })
    content.push({ id, kind: 'figure3D', path: id + '.json' })
    data.set(id + '.json', Buffer.from(JSON.stringify({ format: 2, kind: 'figure3D', id, model: body, clips })))
  }
  data.set('cast.json', Buffer.from(JSON.stringify({ content, assets })))
  return data
}
