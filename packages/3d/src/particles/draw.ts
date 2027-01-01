import { secondsFromTicks, type Emitter, type EmitterTime, type Renderer, type Vector3D } from '@automataframework/core'
import type { Batch } from '../geometry/batches.ts'
import { compose } from '../geometry/matrix.ts'
import { queue } from '../draw/commands.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { computed, cpuBoxes, type Burst } from './instances.ts'

type Request = { file: Emitter; time: EmitterTime; impact: { position3D?: Vector3D | undefined } }

function computedBoxes(burst: Burst, count: number, age: number, births: Map<string, number>) {
  const key = burst.file.seed + ':' + burst.time.startTick
  const ordinal = births.get(key) ?? 0
  births.set(key, ordinal + 1)
  // Every camera builds a new batch, but only the main graph fills this burst's geometry.
  const instances = new Float32Array(0)
  return (batch: Batch) => {
    if (!computed.get(instances)) {
      const tint = batch.uniforms.slice(figureOffset.tint, figureOffset.owner)
      computed.set(instances, { ...burst, count, age, tint, ordinal })
    }
    return instances
  }
}

export function drawParticles(renderer: Renderer, requests: readonly Request[], budget: number, lessMotion: boolean) {
  let births: Map<string, number> | undefined
  for (const { file, time: sample, impact } of requests) {
    const origin = impact.position3D
    if (!origin || (lessMotion && file.lessMotion === 'none')) continue
    const time = lessMotion ? { ...sample, tick: sample.startTick, tickProgress: 0 } : sample
    const age = secondsFromTicks(time.tick - time.startTick + time.tickProgress)
    const count = age >= 0 && age < file.life ? Math.min(budget, file.gpu?.count ?? 0) : 0
    budget -= count
    const burst = { file, time, origin }
    const rows = count ? computedBoxes(burst, count, age, (births ??= new Map())) : cpuBoxes(burst)
    if (!rows) continue
    queue(
      renderer,
      {
        boxes(batch, projection) {
          batch.instances = rows(batch)
          batch.uniforms.set(projection)
          batch.uniforms.set(compose({ x: 0, y: 0, z: 0 }).subarray(0, 12), figureOffset.normals)
          batch.uniforms.fill(1, figureOffset.tint, figureOffset.owner)
        },
      },
      { position3D: origin, material: file.material },
    )
  }
}
