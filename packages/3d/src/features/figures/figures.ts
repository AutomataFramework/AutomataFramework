import { partOf, type Context, type OpenStage, type Result } from '@automataframework/core'
import type { Geometry3D, GraphicsBackend3D } from '../backend/backend.ts'
import { queueFigure3D } from '../draw/draw.ts'
import { loadFigures3D } from '../figure-read/read.ts'
import { giveFigures3D } from '../figure-read/play.ts'
import { readGlb3D } from '../gltf-meshes/model.ts'
import { readSplats3D } from '../gltf-splats/read.ts'
import { readSkin3D } from '../gltf-skins/read.ts'
import { remapJoints3D } from '../rig/rig.ts'
import { meshSurface3D } from '../mesh-surface/mesh.ts'
import { splatSurface3D } from '../splat-surface/splat.ts'

const key = Symbol('figure draws')
const draws = (into?: Context) => partOf(key, () => new Map<string, { parts: Geometry3D[]; order: number[] }>(), into)
function checked<Value>(result: Result<Value>) {
  if (result.ok) return result.value
  const { message, fix } = result.problems[0]!
  throw new Error(message + ' ' + fix)
}
type Options = Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>
export async function loadFigureDraws3D(backend: GraphicsBackend3D, options: Options, own: Context) {
  const { manifest } = options
  if (!manifest.content.some((entry) => entry.kind === 'figure3D')) return options
  const cache = new Map<string, Promise<Blob>>()
  function read(path: string) {
    let result = cache.get(path)
    if (!result) cache.set(path, (result = options.read(path)))
    return result
  }
  const bytes = async (path: string) => new Uint8Array(await (await read(path)).arrayBuffer())
  const figures = checked(await loadFigures3D(manifest, bytes))
  const prepared = draws(own)
  let meshes: ReturnType<typeof meshSurface3D> | undefined
  let splats: ReturnType<typeof splatSurface3D> | undefined
  const figureModels = new Set<string>()
  for (const { id, model, rig, surface, names } of figures.values()) {
    figureModels.add(model)
    const original = manifest.assets.find((asset) => asset.id === model)!.path
    const path = surface === 'mesh' ? original : original.replace(/\.glb$/, '.splat.glb')
    // oxlint-disable-next-line no-await-in-loop
    const data = await bytes(path).catch((error: unknown) => {
      if (surface === 'mesh') throw error
      const figurePath = manifest.content.find((entry) => entry.id === id)!.path
      throw new Error(
        `${id} has "surface": "splat", but ${path} is not there. Run \`automata bake\`, or set "surface": "mesh" in ${figurePath}.`,
      )
    })
    const file = surface === 'mesh' ? checked(readGlb3D(path, data)) : checked(readSplats3D(path, data))
    const order = checked(remapJoints3D(rig, file, path, names))
    const skin = checked(readSkin3D(file, path))
    let parts: Geometry3D[]
    if ('meshes' in file) {
      meshes ??= meshSurface3D(backend)
      // oxlint-disable-next-line no-await-in-loop
      parts = await meshes.prepareModel(file, path, skin)
    } else {
      const renderer = (splats ??= splatSurface3D(backend))
      parts = file.splats.map((points, index) => renderer.prepareSkin(points, skin.primitives[index]!))
    }
    prepared.set(id, { parts, order })
  }
  giveFigures3D(figures, own)
  return { manifest, read, figureModels }
}
export function drawFigure3D(
  figure: string,
  pose: { root?: readonly number[]; matrices: readonly number[] },
  { owner, material, color = 0xffffff }: { owner?: number; material?: string; color?: number } = {},
) {
  const prepared = draws().get(figure)
  if (!prepared) throw new Error(`List ${figure} as a figure3D file in automata.json.`)
  const { parts, order } = prepared
  const joints = new Float32Array(order.length * 12)
  for (const [index, joint] of order.entries()) {
    if (pose.matrices.length < (joint + 1) * 16) throw new Error(`The pose for ${figure} is missing joint ${joint}.`)
    for (let row = 0; row < 3; row++)
      for (let column = 0; column < 4; column++)
        joints[index * 12 + row * 4 + column] = pose.matrices[joint * 16 + column * 4 + row]!
  }
  const root = pose.root ?? pose.matrices
  queueFigure3D(
    parts,
    joints,
    { x: root[12]!, y: root[13]!, z: root[14]! },
    {
      ...(material && { material }),
      position3D: { x: 0, y: 0, z: 0 },
      color: '#' + color.toString(16).padStart(6, '0'),
      ...(owner !== undefined && { owner }),
    },
  )
}
