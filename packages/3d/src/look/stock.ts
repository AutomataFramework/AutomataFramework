import type { BuiltScene } from '../built-scene/types.ts'
import { material, type Material } from '../materials/material.ts'
import { loadStockTextures } from './textures.ts'
import brick from '../../presets/materials/brick.json' with { type: 'json' }
import plaster from '../../presets/materials/plaster.json' with { type: 'json' }
import cobble from '../../presets/materials/cobble.json' with { type: 'json' }
import wood from '../../presets/materials/wood.json' with { type: 'json' }
import iron from '../../presets/materials/iron.json' with { type: 'json' }
import brass from '../../presets/materials/brass.json' with { type: 'json' }
import glass from '../../presets/materials/glass.json' with { type: 'json' }
import slate from '../../presets/materials/slate.json' with { type: 'json' }
import stone from '../../presets/materials/stone.json' with { type: 'json' }
import glow from '../../presets/materials/glow.json' with { type: 'json' }
import concrete from '../../presets/materials/concrete.json' with { type: 'json' }
import asphalt from '../../presets/materials/asphalt.json' with { type: 'json' }
import stucco from '../../presets/materials/stucco.json' with { type: 'json' }
import tile from '../../presets/materials/tile.json' with { type: 'json' }
import steel from '../../presets/materials/steel.json' with { type: 'json' }
import shutter from '../../presets/materials/shutter.json' with { type: 'json' }
import canvas from '../../presets/materials/canvas.json' with { type: 'json' }
import fabric from '../../presets/materials/fabric.json' with { type: 'json' }
import chrome from '../../presets/materials/chrome.json' with { type: 'json' }
import copper from '../../presets/materials/copper.json' with { type: 'json' }
import rubber from '../../presets/materials/rubber.json' with { type: 'json' }
import skin from '../../presets/materials/skin.json' with { type: 'json' }
import eyes from '../../presets/materials/eyes.json' with { type: 'json' }
import enamel from '../../presets/materials/enamel.json' with { type: 'json' }

import outlineHull from '../../presets/materials/outline-hull.json' with { type: 'json' }
import outlineHullPass from '../../presets/materials/outline-hull-pass.json' with { type: 'json' }
import outlineThroughWall from '../../presets/materials/outline-through-wall.json' with { type: 'json' }
import outlineThroughWallPass from '../../presets/materials/outline-through-wall-pass.json' with { type: 'json' }
import hitFlash from '../../presets/materials/hit-flash.json' with { type: 'json' }
import hitFlashPass from '../../presets/materials/hit-flash-pass.json' with { type: 'json' }
import rimHighlight from '../../presets/materials/rim-highlight.json' with { type: 'json' }
import rimHighlightPass from '../../presets/materials/rim-highlight-pass.json' with { type: 'json' }
import xRay from '../../presets/materials/x-ray.json' with { type: 'json' }
import xRayPass from '../../presets/materials/x-ray-pass.json' with { type: 'json' }

const first = { outlineHull, outlineThroughWall, hitFlash, rimHighlight, xRay }
const linked = { outlineHullPass, outlineThroughWallPass, hitFlashPass, rimHighlightPass, xRayPass }
export const recipes = Object.freeze(Object.values({ ...first, ...linked }))
const walls = { brick, plaster, concrete, stucco, shutter, wood }
const paving = { cobble, slate, stone, asphalt, tile }
const stock = { ...walls, ...paving, iron, brass, canvas, fabric, glass, glow, steel, chrome, copper, rubber, enamel }
const presets = { ...stock, skin, eyes, ...Object.fromEntries(recipes.map((file) => [file.id, file])) }
export function stockMaterial(name?: string): Material {
  const key = name && Object.hasOwn(presets, name) ? (name as keyof typeof presets) : 'stone'
  return material.schema.parse(presets[key])
}

export async function stockSceneFiles(
  scene: BuiltScene | null,
  read: (path: string) => Promise<Blob>,
  overrides?: Readonly<Record<string, unknown>>,
) {
  if (!scene) return null
  const materials = { ...scene.surfaces?.materials }
  const names = new Set<string>()
  for (const mesh of scene.meshes) {
    const name = mesh.material ?? 'stone'
    if (Object.hasOwn(materials, name) || name.startsWith('decal-')) continue
    const file = stockMaterial(name)
    if (overrides?.[name]) {
      materials[name] = { ...file, maps: {} }
      continue
    }
    materials[name] = file
    for (const key of Object.values(file.maps)) if (key) names.add(key)
  }
  const pictures = await loadStockTextures(
    (path) => read(new URL(`../../presets/textures/${path}`, import.meta.url).href),
    names,
  )
  return { ...scene, surfaces: { materials, pictures: { ...pictures, ...scene.surfaces?.pictures } } }
}

export function overrideStockMaps(
  prepared: BuiltScene | null,
  original: BuiltScene | null,
  overrides?: Readonly<Record<string, unknown>>,
) {
  if (!prepared?.surfaces || !overrides) return prepared
  const materials = { ...prepared.surfaces.materials }
  for (const name of Object.keys(overrides)) {
    if (!overrides[name]) continue
    const file = materials[name]
    if (file && !original?.surfaces?.materials[name]) materials[name] = { ...file, maps: {} }
  }
  return { ...prepared, surfaces: { ...prepared.surfaces, materials } }
}
