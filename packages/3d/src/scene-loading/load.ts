import { contentValue, loadAssetBundle, type AssetServer } from '@automataframework/core'
import { z } from 'zod'
import { cameraComponents } from '../cameras/targets.ts'
import { effectComponents } from '../effects/lighting.ts'
import { material as sceneMaterial } from '../materials/material.ts'
import { prefabReferences } from '../prefabs/links.ts'
import { type Prefab, sceneKind3D, prefabKind as makePrefabKind } from '../scene/schema.ts'
import { resolveScene } from '../scene/resolve.ts'
import { readModel } from '../models/splats.ts'

const components = {
  ...cameraComponents,
  ...effectComponents,
  sound: z.object({ sound: z.string() }),
}
const sceneKind = sceneKind3D({ components })
const prefabKind = makePrefabKind({ components })

type Read = (ids: readonly string[]) => Promise<Record<string, unknown>>

export async function sceneFiles3D(read: Read, id: string) {
  const scene = contentValue(sceneKind, (await read([id]))[id])
  const prefabs = new Map<string, Prefab>()
  let pending = prefabReferences(scene)
  while (pending.length) {
    const names = [...new Set(pending.map((item) => item.id))].filter((name) => !prefabs.has(name))
    // oxlint-disable-next-line no-await-in-loop -- nested prefabs name the next set.
    const files = await read(names)
    pending = []
    for (const name of names) {
      const prefab = contentValue(prefabKind, files[name])
      prefabs.set(name, prefab)
      pending.push(...prefabReferences(prefab))
    }
  }
  return resolveScene(scene, undefined, Object.fromEntries(prefabs))
}

/** Load a 3D scene and its referenced assets as one bundle.
 * @param assets - Game asset server.
 * @param id - Scene id.
 * @example `loadScene(assets, 'room')`
 */
export function loadScene(assets: AssetServer, id: string) {
  return loadAssetBundle(assets, id, async (read) => {
    const content = await sceneFiles3D(read, id)
    const surfaces = new Map<string, 'mesh' | 'splat'>()
    const finishes = new Set<string>()
    const textureNames = new Set<string>()
    const sounds = new Set<string>()
    for (const item of content.objects) {
      if (item.model) surfaces.set(item.model.split('/')[0]!, item.surface ?? 'mesh')
      const fields = item.components as { material3D?: { material: string }; sound?: { sound: string } } | undefined
      const sprite = item.components?.sprite3D as { picture: string; normalMap?: string; material?: string } | undefined
      if (sprite) {
        textureNames.add(sprite.picture)
        if (sprite.normalMap) textureNames.add(sprite.normalMap)
        if (sprite.material) finishes.add(sprite.material)
      }
      if (fields?.material3D) finishes.add(fields.material3D.material)
      if (fields?.sound) sounds.add(fields.sound.sound)
    }
    const files = await read([...surfaces.keys(), ...finishes, ...sounds])
    const models = Object.fromEntries(
      [...surfaces].map(([name, surface]) => {
        const data = files[name]
        if (!(data instanceof Uint8Array)) return [name, data]
        const parsed = readModel({ id: name, path: name, kind: 'model3D', surface }, data)
        if (!parsed.ok) throw Error(parsed.problems[0]!.message)
        return [name, parsed.value]
      }),
    )
    const materials = Object.fromEntries([...finishes].map((name) => [name, contentValue(sceneMaterial, files[name])]))
    const layers = Object.values(materials).flatMap((file) => file.layers ?? [])
    const names = [...new Set(layers.map((layer) => layer.material))].filter((name) => !finishes.has(name))
    if (names.length) {
      const extra = await read(names)
      for (const name of names) materials[name] = contentValue(sceneMaterial, extra[name])
    }
    for (const { mask } of layers) if (typeof mask === 'object') textureNames.add(mask.map)
    const pictures = Object.values(materials).flatMap((material) =>
      Object.values(material.maps).filter((value) => value !== undefined),
    )
    return {
      content,
      models,
      materials,
      textures: await read([...new Set([...pictures, ...textureNames])]),
      sounds: Object.fromEntries([...sounds].map((name) => [name, files[name]])),
    }
  })
}
