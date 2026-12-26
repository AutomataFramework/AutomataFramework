import { contentValue, loadAssetBundle, type AssetServer } from '@automataframework/core'
import { z } from 'zod'
import { cameraComponents3D } from '../cameras/targets.ts'
import { effectComponents3D } from '../effects/lighting.ts'
import { material3D } from '../materials/material.ts'
import { prefabReferences } from '../prefabs/links.ts'
import { type Prefab3D, sceneKind3D, prefabKind3D } from '../scene/schema.ts'
import { resolveScene3D } from '../scene/resolve.ts'
import { readModel3D } from '../models/splats.ts'

const components = {
  ...cameraComponents3D,
  ...effectComponents3D,
  sound: z.object({ sound: z.string() }),
}
const sceneKind = sceneKind3D({ components })
const prefabKind = prefabKind3D({ components })

type Read = (ids: readonly string[]) => Promise<Record<string, unknown>>

export async function sceneFiles3D(read: Read, id: string) {
  const scene = contentValue(sceneKind, (await read([id]))[id])
  const prefabs = new Map<string, Prefab3D>()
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
  return resolveScene3D(scene, undefined, Object.fromEntries(prefabs))
}

export function loadScene3D(assets: AssetServer, id: string) {
  return loadAssetBundle(assets, id, async (read) => {
    const content = await sceneFiles3D(read, id)
    const surfaces = new Map<string, 'mesh' | 'splat'>()
    const finishes = new Set<string>()
    const sprites = new Set<string>()
    const sounds = new Set<string>()
    for (const item of content.objects) {
      if (item.model) surfaces.set(item.model.split('/')[0]!, item.surface ?? 'mesh')
      const fields = item.components as { material3D?: { material: string }; sound?: { sound: string } } | undefined
      const sprite = item.components?.sprite3D as { picture: string; normalMap?: string; material?: string } | undefined
      if (sprite) {
        sprites.add(sprite.picture)
        if (sprite.normalMap) sprites.add(sprite.normalMap)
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
        const parsed = readModel3D({ id: name, path: name, kind: 'model3D', surface }, data)
        if (!parsed.ok) throw Error(parsed.problems[0]!.message)
        return [name, parsed.value]
      }),
    )
    const materials = Object.fromEntries([...finishes].map((name) => [name, contentValue(material3D, files[name])]))
    const pictures = Object.values(materials).flatMap((material) =>
      [...Object.values(material.maps), material.physical?.baked].filter((value) => value !== undefined),
    )
    return {
      content,
      models,
      materials,
      textures: await read([...new Set([...pictures, ...sprites])]),
      sounds: Object.fromEntries([...sounds].map((name) => [name, files[name]])),
    }
  })
}
