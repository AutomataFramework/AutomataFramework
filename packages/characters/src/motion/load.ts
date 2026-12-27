import { contentValue, loadAssetBundle, type AssetServer } from '@automataframework/core'
import { figureKinds, readFigure, readModel, prop, type SkinModel } from '@automataframework/3d/scene'
import { z } from 'zod'
import type { Appearance } from '../recipe/schema.ts'

const character = z.object({ figure: z.string(), appearance: z.string(), sockets: z.string() })

// The build checks the recipe. At runtime only the links and the parts they select are needed.
const partId = z.string().min(1)
const garments = z.array(z.looseObject({ id: partId }))
const style = z.looseObject({ id: partId, locks: z.int().positive() })
const appearanceFile = z.looseObject({
  kind: z.literal('appearance3D'),
  id: partId,
  base: partId,
  outfit: z.union([partId, garments]),
  hair: z.union([partId, style]),
})
const outfitFile = z.object({ kind: z.literal('outfit3D'), garments })
const hairFile = style.extend({ kind: z.literal('hair3D'), uid: z.string().optional(), format: z.int() })

/** Load a character and its motion assets as one bundle.
 * @param assets - Game asset server.
 * @param id - Character id.
 * @example `loadCharacter(assets, 'guide')`
 */
export function loadCharacter(assets: AssetServer, id: string) {
  return loadAssetBundle(assets, id, async (read) => {
    const ids = character.parse((await read([id]))[id])
    const parts = await read([ids.figure, ids.appearance, ids.sockets])
    const file = contentValue(figureKinds.figure3D, parts[ids.figure])
    const recipe = appearanceFile.parse(parts[ids.appearance])
    const sockets = contentValue(prop, parts[ids.sockets]).sockets ?? []
    const models = new Set([file.model, ...(file.clips ?? []).map((clip) => clip.model ?? file.model)])
    const names = [recipe.outfit, recipe.hair].filter((value) => typeof value === 'string')
    const files = await read([...models, ...names])
    const outfit = typeof recipe.outfit === 'string' ? outfitFile.parse(files[recipe.outfit]).garments : recipe.outfit
    const hair = typeof recipe.hair === 'string' ? hair3DParts(files[recipe.hair]) : recipe.hair
    const appearance = { ...recipe, outfit, hair } as Appearance
    const skins: Record<string, SkinModel> = Object.create(null)
    for (const name of models) {
      const data = files[name]
      if (!(data instanceof Uint8Array)) skins[name] = data as SkinModel
      else {
        const surface = name === file.model ? file.surface : 'mesh'
        const parsed = readModel({ kind: 'model3D', id: name, path: name, surface }, data)
        if (!parsed.ok) throw Error(parsed.problems[0]!.message)
        skins[name] = parsed.value
      }
    }
    const figure = readFigure(file, skins, {})
    if (!figure.ok) throw Error(figure.problems[0]!.message)
    return {
      figure: figure.value,
      appearance,
      outfit: appearance.outfit,
      hair: appearance.hair,
      clips: figure.value.clips,
      sockets,
      models: skins,
    }
  })
}
function hair3DParts(value: unknown) {
  const { kind: _kind, uid: _uid, format: _format, ...hair } = hairFile.parse(value)
  return hair
}
