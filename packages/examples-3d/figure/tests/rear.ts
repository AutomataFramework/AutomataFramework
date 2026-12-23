import { packGlb3D } from '@automataframework/3d/bake'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createSimulationHost } from '@automataframework/core'
import { readGlb3D, readRig3D, pose3D, poseFigure3D, compose3D, type Figure3D } from '@automataframework/3d/scene'
import { motion3D, proceduralLayer3D } from '@automataframework/characters-3d'

export function rearPoses(folder: string, id: string) {
  const model = readGlb3D(id, readFileSync(join(folder, 'built', id + '.glb')))
  if (!model.ok) throw Error(model.problems[0]!.message)
  const rig = readRig3D(model.value, id)
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  const figure: Figure3D = { id, model: id, surface: 'mesh', rig: rig.value, clips: new Map() }
  const context = createSimulationHost()
  try {
    return [0.2, 0.45, 0.95, 'run', 'reach', 0.0625, 0.5625, 0.625, 0.875].flatMap((phase) => {
      const actor = context.world.spawn(pose3D, motion3D)
      const { intent } = actor.get(motion3D)!
      const layer = proceduralLayer3D(actor, figure, () => 0)
      const matrices: number[] = []
      const root = compose3D({ x: 0, y: 0, z: 0 })
      // Establish planted feet before the jump recovery.
      for (let tick = 0; tick < 16; tick++) {
        if (tick === 12) {
          if (phase === 'reach') Object.assign(intent, { action: { kind: 'reach', progress: 0.5 } })
          else if (phase === 'run') Object.assign(intent, { speed: 3.4, phase: 0.45 })
          else Object.assign(intent, { action: { kind: 'recover', progress: 0.36 }, speed: 3.4, phase })
        }
        poseFigure3D(figure.rig, [layer], root, matrices)
      }
      return [150, 180, 210].map((degrees) => {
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
    })
  } finally {
    context.destroy()
  }
}

// Mark skin, inner garments and the front strap in magenta without changing geometry or depth.
export function markLayers(path: string) {
  const bytes = readFileSync(path)
  const length = bytes.readUInt32LE(12)
  const model = JSON.parse(bytes.toString('utf8', 20, 20 + length))
  if (!path.endsWith('.splat.glb')) {
    for (const primitive of model.meshes[0].primitives) {
      const slot = primitive.extras.automataSlot
      if (slot !== 'strap' && slot !== 'body') continue
      primitive.material = model.materials.length
      model.materials.push({
        doubleSided: true,
        pbrMetallicRoughness: { metallicFactor: 0, baseColorFactor: slot === 'strap' ? [0, 1, 0, 1] : [1, 0, 0, 1] },
      })
    }
    return Buffer.from(packGlb3D(model, bytes.subarray(28 + length)))
  }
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
    if (layer === 20) continue
    const strap = layer === 21 && path.endsWith('watchman.splat.glb') && bytes.readFloatLE(position(i) + 8) < 0
    for (let channel = 0; channel < 3; channel++)
      bytes.writeFloatLE(((channel === 1) === strap ? 0.5 : -0.5) / 0.28209479, colour(i) + 4 * channel)
  }
  return bytes
}
