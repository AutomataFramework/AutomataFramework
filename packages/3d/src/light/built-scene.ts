import { decodeShards } from '../built-scene/shards.ts'
import { z } from 'zod'
import { readBuiltScene } from '../built-scene/read.ts'
import { readLightField } from './field.ts'

/**
 * Loads a built scene and its assets from the build manifest.
 * @param read - Reads resources by ID.
 * @param id - Scene build name.
 * @param extra - Additional resources to request.
 */
export async function builtScene(
  read: (ids: readonly string[]) => Promise<Record<string, unknown>>,
  id: string,
  extra: readonly string[] = [],
) {
  const root = 'built/' + id + '/'
  const manifest = root + 'manifest.json'
  const { outputs } = z
    .object({ outputs: z.array(z.object({ path: z.string() })) })
    .parse((await read([manifest]))[manifest])
  const anatomy = outputs.some(({ path }) => path.endsWith('/anatomy.glb'))
  const shards = outputs
    .map(({ path }) => path.split('/').at(-1)!)
    .filter((name) => /^shards\.[a-z0-9.-]+\.bin$/.test(name))
  const paths = ['shell.glb', 'light.bin', ...(anatomy ? ['anatomy.glb'] : []), ...extra, ...shards]
  const files = await read(paths.map((path) => root + path))
  const light = readLightField(files[root + 'light.bin'] as Uint8Array)
  const built = readBuiltScene(files[root + 'shell.glb'] as Uint8Array, {
    light,
    ...(anatomy && { anatomy: files[root + 'anatomy.glb'] as Uint8Array }),
  })
  if (shards.length)
    built.shards = new Map(
      shards.map((name) => [name.slice(7, -4).replaceAll('.', '/'), decodeShards(files[root + name] as Uint8Array)]),
    )
  return { built, light, files, root }
}
