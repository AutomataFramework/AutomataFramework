import type { CompiledSectors } from '../plan-compile/check.ts'
import { convertPicture } from './palette.ts'
import { loadPalette3D } from './palette-file.ts'
import { writePng } from '../pictures/png.ts'
import { join } from 'node:path'
import { existsSync, lstatSync, mkdirSync, readdirSync, unlinkSync } from 'node:fs'
import { surfaceMaterial, surfaceMaterials } from '@automataframework/3d/scene'
/** Lists surface materials available to the builder. */
export const materials = surfaceMaterials
/**
 * Samples a material at a texture coordinate and wear level.
 * @param name - Material name.
 * @param condition - Surface condition.
 * @param u - Horizontal texture coordinate.
 * @param v - Vertical texture coordinate.
 */
export function sampleMaterial(name: string, condition: 'pristine' | 'weathered' | 'worn', u: number, v: number) {
  const base = surfaceMaterial(name, condition)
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
