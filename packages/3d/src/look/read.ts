import { type Renderer, contentValue } from '@automataframework/core'
import { look3D, atmosphere3D, type LookSettings3D, type Atmosphere3D } from './appearance-settings.ts'
type Reader = NonNullable<Renderer['read']>
type Manifest = NonNullable<Renderer['manifest']>
export async function readAppearance(manifest: Manifest, read: Reader) {
  const looks = new Map<string, LookSettings3D>()
  const atmospheres = new Map<string, Atmosphere3D>()
  await Promise.all(
    manifest.content.map(async (entry) => {
      if (entry.kind !== 'look3D' && entry.kind !== 'atmosphere3D') return
      const file = JSON.parse(await (await read(entry.path)).text())
      if (entry.kind === 'look3D') looks.set(entry.id, contentValue(look3D, file))
      else atmospheres.set(entry.id, contentValue(atmosphere3D, file))
    }),
  )
  return { looks, atmospheres }
}
