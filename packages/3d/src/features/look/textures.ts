import type { TextureSource3D } from '../backend/backend.ts'
type Pictures = Readonly<Record<string, TextureSource3D>>
/** Share one selection between Vintage textures and Modern material overrides. */
export function materialTextures3D({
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
