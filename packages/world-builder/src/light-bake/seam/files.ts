import { lstatSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { join } from 'node:path'
import { prepareBake } from '../bake.ts'

type Prepared = ReturnType<typeof prepareBake>
const view = (values: Float32Array) => Buffer.from(values.buffer, values.byteOffset, values.byteLength)
const isNatural = (value: number) => Number.isSafeInteger(value) && value >= 0
export function save(out: string, name: string, bytes: string | Buffer) {
  mkdirSync(out, { recursive: true })
  if (!lstatSync(out).isDirectory()) throw Error('Expected a bake folder.')
  const path = join(out, name)
  writeFileSync(path + '.tmp', bytes, { flag: 'wx' })
  try {
    renameSync(path + '.tmp', path)
  } finally {
    rmSync(path + '.tmp', { force: true })
  }
  return path
}
/** AFLB v1. Little-endian u32 version, vertex, index, triangle and range counts.
 * Expanded triangles have identity indices. Asset occluders have no shading attributes.
 */
function pack({ scene, input, config, positions: probes, regions }: Prepared) {
  const assets = input.assets ?? []
  const streams = [...scene.meshes.map((mesh) => mesh.positions), ...assets]
  const count = streams.reduce((sum, values) => sum + values.length / 3, 0)
  const geometry = Buffer.alloc(24 + count * 36 + (count / 3) * 2)
  geometry.write('AFLB')
  const header = [1, count, count, count / 3, streams.length]
  header.forEach((value, index) => geometry.writeUInt32LE(value, 4 + index * 4))
  const names = [...new Set([null, ...scene.meshes.map((mesh) => mesh.material ?? null)])]
  let first = 0
  const ranges = streams.map((positions, slot) => {
    const mesh = scene.meshes[slot]
    const length = positions.length / 3
    const index = names.indexOf(mesh?.material ?? null)
    const range = { first, length, owner: mesh?.owner, region: mesh?.lightmapRegion, material: index }
    geometry.set(view(positions), 24 + 12 * first)
    if (mesh) {
      geometry.set(view(mesh.normals), 24 + 12 * (count + first))
      geometry.set(view(mesh.lightmapUV), 24 + 24 * count + 8 * first)
    }
    for (let vertex = first; vertex < first + length; vertex++)
      geometry.writeUInt32LE(vertex, 24 + 32 * count + 4 * vertex)
    for (let face = first / 3; face < (first + length) / 3; face++)
      geometry.writeUInt16LE(index, 24 + 36 * count + 2 * face)
    first += length
    return range
  })
  const layout = regions.map(({ region, width, height }) => ({ region, width, height }))
  const shell = Buffer.from(input.shell).toString('base64')
  const anatomy = input.anatomy && Buffer.from(input.anatomy).toString('base64')
  const sources = { ...input, shell, anatomy, assets: assets.length }
  const metadata = { format: 1, settings: config, names, ranges, probes, layout, sources }
  return { geometry, metadata }
}
export function writeJob(prepared: Prepared, out: string) {
  const { geometry, metadata } = pack(prepared)
  const scene = save(out, 'scene.json', JSON.stringify(metadata))
  const path = save(out, 'geometry.bin', geometry)
  return { scene, geometry: path, out, threads: 1, seed: metadata.settings.seed }
}
/** The original GLBs preserve the exact hash input and moving-owner metadata. Check all expanded attributes before tracing. */
export function readJob(job: { scene: string; geometry: string; seed: number; threads: number }) {
  const source = JSON.parse(readFileSync(job.scene, 'utf8')) as ReturnType<typeof pack>['metadata']
  if (source.format !== 1 || !Number.isSafeInteger(job.threads) || job.threads < 1) throw Error('Invalid bake job.')
  const bytes = readFileSync(job.geometry)
  const { shell, anatomy, assets: count, ...rest } = source.sources
  const mismatch = 'Mismatched bake files.'
  if (!isNatural(count) || count > source.ranges.length || bytes.length < 24 || bytes.byteOffset % 4)
    throw Error(mismatch)
  const assets = source.ranges.slice(source.ranges.length - count).map(({ first, length }) => {
    if (!isNatural(first) || !isNatural(length) || 24 + 12 * (first + length) > bytes.byteLength) throw Error(mismatch)
    return new Float32Array(bytes.buffer, bytes.byteOffset + 24 + 12 * first, length * 3)
  })
  const input = { ...rest, shell: Buffer.from(shell, 'base64'), assets }
  const detail = anatomy ? { anatomy: Buffer.from(anatomy, 'base64') } : {}
  const prepared = prepareBake({ ...input, ...detail }, source.settings)
  const { geometry, metadata } = pack(prepared)
  if (!geometry.equals(bytes) || !isDeepStrictEqual(JSON.parse(JSON.stringify(metadata)), source)) throw Error(mismatch)
  if (!Number.isSafeInteger(job.seed)) throw Error('Invalid bake seed.')
  prepared.config.seed = job.seed
  return prepared
}
