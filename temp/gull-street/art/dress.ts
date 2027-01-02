// Sews every figure from its recipe. The command `automata figure author` does the same, but only from built packages.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { automataBase } from '@automataframework/base-figures'
import { authorFigure } from '@automataframework/characters/author'
import { memoryFolder } from '@automataframework/core'
import { cast } from './cast.ts'

const supplied = (path: string) => join(import.meta.dirname, '../node_modules/@automataframework/base-figures', path)
export async function dressCast(folder: string) {
  for (const base of automataBase) {
    mkdirSync(join(folder, 'base-figures/models'), { recursive: true })
    mkdirSync(join(folder, 'base-figures/templates'), { recursive: true })
    for (const path of [base.template, base.asset.path])
      writeFileSync(join(folder, 'base-figures', path), readFileSync(supplied(path)))
  }
  const bases = ['SOURCE.md', ...automataBase.flatMap(({ template, asset }) => [template, asset.path])]
  const files = {
    project: memoryFolder(),
    supplied: memoryFolder(
      Object.fromEntries(bases.map((path) => [path, new Uint8Array(readFileSync(supplied(path)))])),
    ),
  }
  for (const id of cast) {
    const source = join(folder, 'content', id + '.json')
    const model = join(folder, 'built', id + '.glb')
    const figure = {
      format: 1,
      kind: 'figure3D',
      id: id + '-figure',
      model: id + '-body',
      surface: 'mesh',
      bake: { count: 48000, interpolateBindings: true, density: { face: 6, hands: 3 } },
    }
    writeFileSync(join(folder, 'built', id + '.json'), JSON.stringify(figure, null, 2) + '\n')
    if (existsSync(model) && statSync(model).mtimeMs > statSync(source).mtimeMs) continue
    const recipe = JSON.parse(readFileSync(source, 'utf8'))
    // One at a time, to keep a single fitting in memory.
    // oxlint-disable-next-line no-await-in-loop
    const made = await authorFigure(recipe.base, recipe, files)
    if (!made.ok) throw Error(id + ': ' + JSON.stringify(made.problems))
    writeFileSync(model, made.value.bytes)
  }
}
