import { packGlb } from '@automataframework/3d/bake'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createSimulationHost } from '@automataframework/core'
import { readGlb, readRig, pose, poseFigure, compose, type Figure } from '@automataframework/3d/scene'
import { motion, proceduralLayer } from '@automataframework/characters'

export function rearPoses(folder: string, id: string) {
  const model = readGlb(id, readFileSync(join(folder, 'built', id + '.glb')))
  if (!model.ok) throw Error(model.problems[0]!.message)
  const rig = readRig(model.value, id)
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  const figure: Figure = { id, model: id, surface: 'mesh', rig: rig.value, clips: new Map() }
  const context = createSimulationHost()
  try {
    return [0.2, 0.45, 0.95, 'run', 'reach', 0.0625, 0.5625, 0.625, 0.875].flatMap((phase) => {
      const actor = context.world.spawn(pose, motion)
      const { intent } = actor.get(motion)!
      const layer = proceduralLayer(actor, figure, () => 0)
      const matrices: number[] = []
      const root = compose({ x: 0, y: 0, z: 0 })
      // Establish planted feet before the jump recovery.
      for (let tick = 0; tick < 16; tick++) {
        if (tick === 12) {
          if (phase === 'reach') Object.assign(intent, { action: { kind: 'reach', progress: 0.5 } })
          else if (phase === 'run') Object.assign(intent, { speed: 3.4, phase: 0.45 })
          else Object.assign(intent, { action: { kind: 'recover', progress: 0.36 }, speed: 3.4, phase })
        }
        poseFigure(figure.rig, [layer], root, matrices)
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

// Mark skin and inner garments magenta, the rear strap green and hair yellow.
// Outer locks can hang over the coat where translucent mesh wisps reveal it.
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
    return Buffer.from(packGlb(model, bytes.subarray(28 + length)))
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
    const hair = layer === 5
    for (let channel = 0; channel < 3; channel++) {
      const lit = hair ? channel !== 2 : (channel === 1) === strap
      bytes.writeFloatLE((lit ? 0.5 : -0.5) / 0.28209479, colour(i) + 4 * channel)
    }
  }
  return bytes
}
