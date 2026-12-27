import type { TextureSource } from '../geometry/batches.ts'
type Pictures = Readonly<Record<string, TextureSource>>
/** Share one selection between Vintage textures and Modern material overrides. */
export function materialTextures({
  textures,
  source,
  palette,
}: {
  textures: 'source' | 'palette'
  source: Pictures
  palette: Pictures
}) {
  const selected = textures === 'palette' ? { ...source, ...palette } : source
  const materials = Object.fromEntries(Object.entries(selected).map(([name, texture]) => [name, { texture }]))
  return { textures: selected, materials }
}

/**
 * Load the material copies listed by the environment build.
 * @param read - Reads image resources.
 * @param folder - Directory containing material pictures.
 */
export async function loadMaterialPictures(read: (path: string) => Promise<Blob>, folder: string) {
  const { outputs } = JSON.parse(await (await read(folder + '/manifest.json')).text()) as {
    outputs: { path: string }[]
  }
  const palette: Record<string, TextureSource> = {}
  await Promise.all(
    outputs.map(async ({ path }) => {
      const name = /\/materials\/([^/]+)\.palette\.png$/.exec(path)?.[1]
      if (!name) return
      const picture = await createImageBitmap(await read(folder + '/materials/' + name + '.palette.png'), {
        colorSpaceConversion: 'none',
      })
      const { width, height } = picture
      const context = new OffscreenCanvas(width, height).getContext('2d')!
      context.drawImage(picture, 0, 0)
      picture.close()
      palette[name] = { width, height, bytes: new Uint8Array(context.getImageData(0, 0, width, height).data.buffer) }
    }),
  )
  return palette
}
