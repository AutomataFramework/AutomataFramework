import { addDecal3D, clearDecals3D, loadStockTextures, material, type BuiltScene } from '@automataframework/3d'
import type { RenderOwner } from '@automataframework/core/render'
import { readAsset } from '@automataframework/shell'
import { block } from '../../shared/src/props.ts'

export async function materialStation(meshes: BuiltScene['meshes']) {
  const preset = new URL('../../../3d/presets/materials/cobble.json', import.meta.url)
  const stone = material.schema.parse(await (await readAsset(preset.href)).json())
  const maps = { ...stone.maps, height: stone.maps.colour, detail: 'stone-colour' }
  const pictures = await loadStockTextures(
    async (path) => (await readAsset(new URL(`../../../3d/presets/textures/${path}`, import.meta.url).href)).blob(),
    Object.values(maps).filter((name) => name !== undefined),
  )
  const materials = {
    relief: { ...stone, maps, parallax: { scale: 0.055, steps: 16 }, detailSize: 0.19 },
    patina: {
      ...stone,
      projection: 'triplanar' as const,
      coat: 0.8,
      sheen: 0.6,
      iridescence: 0.45,
      weather: { wear: 0.6, dirt: 0.45, growth: 0.4 },
      layers: [{ id: 'copper', material: 'copper', mask: 'height' as const }],
    },
    copper: { ...stone, maps: {}, linearColour: [0.8, 0.27, 0.09] as const, metallic: 0.65, roughness: 0.32 },
    enamel: { ...stone, maps: {}, linearColour: [0.04, 0.8, 0.92] as const },
  }
  const plinths = ['relief', 'patina'].map((name, index) => {
    const mesh = block({ x: 3.52 + index * 1.96, y: 0.4, z: 0.55 })
    mesh.material = name
    mesh.owner = 2100 + index
    return mesh
  })
  return { meshes: [...meshes, ...plinths], surfaces: { materials, pictures } } satisfies BuiltScene
}

export function paintStation(owner: RenderOwner) {
  clearDecals3D(owner)
  for (const x of [3.52, 5.48]) {
    const mark = { position3D: { x, y: 0.44, z: 0.95 }, normal3D: { x: 0, y: 0, z: 1 }, turn: 45 }
    addDecal3D(owner, { ...mark, size: 0.27, material: 'enamel' })
    addDecal3D(owner, { ...mark, size: 0.14, material: 'copper' })
  }
}
