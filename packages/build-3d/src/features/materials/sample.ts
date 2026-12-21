import { surfaceMaterial3D, surfaceMaterials3D } from '@automataframework/3d/scene'
export const materials3D = surfaceMaterials3D
export function sampleMaterial3D(
  name: keyof typeof materials3D,
  condition: 'pristine' | 'weathered' | 'worn',
  u: number,
  v: number,
) {
  const base = surfaceMaterial3D(name, condition)
  const row = Math.floor(v * 5)
  const column = u * 2 + row * 0.5
  const mortar = name === 'brick' && (v * 5 - row < 0.06 || column - Math.floor(column) < 0.03)
  const grain = Math.imul(Math.floor(u * 64), 1597334677) ^ Math.imul(Math.floor(v * 64), 3812015801)
  const shade = 1 + ((grain & 255) / 255 - 0.5) * base.bump * (0.15 + base.wear * 0.2)
  return {
    ...base,
    colour: base.colour.map((value) => (mortar ? 0.5 : value * shade)),
    metallic: Number(name === 'iron' || name === 'brass'),
  }
}
