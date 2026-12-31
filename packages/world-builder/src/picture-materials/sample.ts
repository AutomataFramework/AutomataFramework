import type { CompiledSectors } from '../plan-compile/compile.ts'
import { convertPicture } from './palette.ts'
import { loadPalette3D } from './palette-file.ts'
import { writePng } from '../pictures/png.ts'
import { join } from 'node:path'
import { existsSync, lstatSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { surfaceMaterial, surfaceMaterials } from '@automataframework/3d/scene'
function finish(id: number, colour: number[], roughness: number, bump: number, glow = 0, transparent = false) {
  return { id, colour, roughness, bump, glow, transparent }
}
/** Fixed inputs to the baked palette copies. Runtime material edits must not change bake digests. */
export const materials = {
  brick: finish(surfaceMaterials.brick, [0.65, 0.335, 0.225], 0.89, 0.42),
  plaster: finish(surfaceMaterials.plaster, [0.84, 0.76, 0.62], 0.91, 0.12),
  cobble: finish(surfaceMaterials.cobble, [0.45, 0.46, 0.465], 0.76, 0.58),
  wood: finish(surfaceMaterials.wood, [0.44, 0.26, 0.145], 0.72, 0.25),
  iron: finish(surfaceMaterials.iron, [0.245, 0.24, 0.225], 0.39, 0.21),
  brass: finish(surfaceMaterials.brass, [0.85, 0.61, 0.285], 0.25, 0.12),
  glass: finish(surfaceMaterials.glass, [0.4, 0.48, 0.51], 0.1, 0.02, 0, true),
  slate: finish(surfaceMaterials.slate, [0.31, 0.325, 0.345], 0.62, 0.28),
  stone: finish(surfaceMaterials.stone, [0.63, 0.6, 0.535], 0.85, 0.36),
  glow: finish(surfaceMaterials.glow, [1, 0.635, 0.2], 0.4, 0, 1.22),
  concrete: finish(surfaceMaterials.concrete, [0.61, 0.59, 0.55], 0.86, 0.32),
  asphalt: finish(surfaceMaterials.asphalt, [0.24, 0.25, 0.265], 0.92, 0.46),
  stucco: finish(surfaceMaterials.stucco, [0.84, 0.79, 0.67], 0.94, 0.38),
  tile: finish(surfaceMaterials.tile, [0.69, 0.77, 0.76], 0.31, 0.12),
  steel: finish(surfaceMaterials.steel, [0.47, 0.51, 0.55], 0.32, 0.13),
  shutter: finish(surfaceMaterials.shutter, [0.33, 0.37, 0.39], 0.54, 0.36),
  canvas: finish(surfaceMaterials.canvas, [0.76, 0.69, 0.56], 0.87, 0.22),
  fabric: finish(surfaceMaterials.fabric, [0.4, 0.46, 0.55], 0.95, 0.29),
  chrome: finish(surfaceMaterials.chrome, [0.73, 0.76, 0.8], 0.08, 0.03),
  copper: finish(surfaceMaterials.copper, [0.77, 0.43, 0.26], 0.34, 0.15),
  rubber: finish(surfaceMaterials.rubber, [0.14, 0.15, 0.16], 0.88, 0.17),
  enamel: finish(surfaceMaterials.enamel, [0.76, 0.8, 0.81], 0.22, 0.06),
}
/**
 * Samples a material at a texture coordinate and wear level.
 * @param name - Material name.
 * @param condition - Surface condition.
 * @param u - Horizontal texture coordinate.
 * @param v - Vertical texture coordinate.
 */
export function sampleMaterial(name: string, condition: 'pristine' | 'weathered' | 'worn', u: number, v: number) {
  if (!Object.hasOwn(materials, name))
    throw Error(`Unknown material "${name}". Choose a material from ${Object.keys(materials).join(', ')}.`)
  const key = name as keyof typeof materials
  const base = { ...materials[key], wear: surfaceMaterial(key, condition).wear }
  const row = Math.floor(v * 5)
  const column = u * 2 + row * 0.5
  const mortar = name === 'brick' && (v * 5 - row < 0.06 || column - Math.floor(column) < 0.03)
  const grain = Math.imul(Math.floor(u * 64), 1597334677) ^ Math.imul(Math.floor(v * 64), 3812015801)
  const period = name === 'tile' ? 0.36 : name === 'concrete' ? 1.4 : 0
  const joint = (value: number) => Math.abs(value - Math.round(value / period) * period) < 0.006
  const seam = period && (joint(u) || joint(v)) ? 0.72 : 1
  const rib = name === 'shutter' ? 1 + 0.11 * Math.cos(v * Math.PI * 20) : 1
  const shade = 1 + ((grain & 255) / 255 - 0.5) * base.bump * (0.15 + base.wear * 0.2)
  return {
    ...base,
    colour: base.colour.map((value) => (mortar ? 0.5 : value * shade * seam * rib)),
    metallic: Number(['iron', 'brass', 'steel', 'shutter', 'chrome', 'copper'].includes(name)),
  }
}

export function materialCopies(cwd: string, plan: CompiledSectors) {
  const copies = new Map<string, () => Uint8Array>()
  if (!plan.palette) return { copies }
  const palette = loadPalette3D(plan.palette, join(cwd, 'public'))
  const width = 64
  for (const sector of plan.sectors)
    for (const surface of Object.values(sector.surfaces)) {
      if (!surface) continue
      const { material, condition = 'weathered' } = surface
      const name = 'materials/' + material + '.palette.png'
      if (copies.has(name)) continue
      copies.set(name, () => {
        const pixels = new Uint8Array(width * width * 4).fill(255)
        for (let i = 0; i < width * width; i++) {
          const sample = sampleMaterial(
            material,
            condition,
            ((i % width) + 0.5) / width,
            (Math.floor(i / width) + 0.5) / width,
          )
          pixels.set(
            sample.colour.map((channel) => Math.round(Math.min(1, channel) * 255)),
            4 * i,
          )
        }
        return writePng(convertPicture({ width, height: width, pixels }, palette))
      })
    }
  return { copies, palette }
}
export function prepareMaterialFolder(directory: string, copies: ReturnType<typeof materialCopies>['copies']) {
  const folder = join(directory, 'materials')
  if (!existsSync(folder) && !copies.size) return
  if (!existsSync(folder)) mkdirSync(folder)
  if (!lstatSync(folder).isDirectory()) throw Error('Use a local materials folder.')
  for (const file of readdirSync(folder))
    if (/^[a-z][a-z0-9-]*\.palette\.png$/.test(file) && !copies.has('materials/' + file)) unlinkSync(join(folder, file))
}
