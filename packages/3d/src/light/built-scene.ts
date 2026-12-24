import { z } from 'zod'
import { readBuiltScene3D } from '../built-scene/read.ts'
import { readLightField3D } from './field.ts'

export async function builtScene3D(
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
  const paths = ['shell.glb', 'light.bin', ...(anatomy ? ['anatomy.glb'] : []), ...extra]
  const files = await read(paths.map((path) => root + path))
  const light = readLightField3D(files[root + 'light.bin'] as Uint8Array)
  const built = readBuiltScene3D(files[root + 'shell.glb'] as Uint8Array, {
    light,
    ...(anatomy && { anatomy: files[root + 'anatomy.glb'] as Uint8Array }),
  })
  return { built, light, files, root }
}
