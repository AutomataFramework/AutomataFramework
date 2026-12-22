import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createContext, release } from '@automataframework/core'
import { readGlb3D, readRig3D, pose3D, poseFigure3D, compose3D, type Figure3D } from '@automataframework/3d/scene'
import { motion3D, proceduralLayer3D } from '@automataframework/characters-3d'

export function jump(folder: string, id: string) {
  const model = readGlb3D(id, readFileSync(join(folder, 'built', id + '.glb')))
  if (!model.ok) throw Error(model.problems[0]!.message)
  const rig = readRig3D(model.value, id)
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  const figure: Figure3D = { id, model: id, surface: 'mesh', rig: rig.value, clips: new Map() }
  const context = createContext()
  try {
    const actor = context.world.spawn(pose3D, motion3D)
    const { intent } = actor.get(motion3D)!
    const layer = proceduralLayer3D(actor, figure, () => 0)
    const matrices: number[] = []
    const root = compose3D({ x: 0, y: 0, z: 0 })
    // Establish planted feet before the jump recovery.
    for (let tick = 0; tick < 16; tick++) {
      if (tick === 12) Object.assign(intent, { action: { kind: 'recover', progress: 0.36 }, speed: 3.4, phase: 0.45 })
      poseFigure3D(figure.rig, [layer], root, matrices)
    }
    return [180, 145, 215].map((degrees) => {
      const angle = (degrees * Math.PI) / 180,
        c = Math.cos(angle),
        s = Math.sin(angle)
      const result = matrices.slice()
      for (let i = 0; i < matrices.length; i += 4) {
        result[i] = c * matrices[i]! + s * matrices[i + 2]!
        result[i + 2] = c * matrices[i + 2]! - s * matrices[i]!
      }
      return result
    })
  } finally {
    release(context)
  }
}

// Mark the inner outfit and front strap in magenta without changing geometry or depth.
export function markLayers(path: string) {
  const bytes = readFileSync(path)
  const length = bytes.readUInt32LE(12)
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + length))
  const attributes = model.meshes[0].primitives[0].attributes
  const at = (name: string, width: number) => {
    const accessor = model.accessors[attributes[name]]
    const view = model.bufferViews[accessor.bufferView]
    return (i: number) => 28 + length + view.byteOffset + (accessor.byteOffset ?? 0) + i * (view.byteStride ?? width)
  }
  const position = at('POSITION', 12),
    region = at('_REGION', 1),
    colour = at('KHR_gaussian_splatting:SH_DEGREE_0_COEF_0', 12)
  for (let i = 0; i < model.accessors[attributes.POSITION].count; i++) {
    const layer = bytes[region(i)]!
    if (![17, 19, 21].includes(layer)) continue
    if (layer === 21 && path.endsWith('watchman.splat.glb') && bytes.readFloatLE(position(i) + 8) < 0) continue
    for (let channel = 0; channel < 3; channel++)
      bytes.writeFloatLE((channel === 1 ? -0.5 : 0.5) / 0.28209479, colour(i) + 4 * channel)
  }
  return bytes
}
