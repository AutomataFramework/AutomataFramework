import { secondsFromTicks, type Renderer } from '@automataframework/core'
import type { Batch } from '../geometry/batches.ts'
import { compose } from '../geometry/matrix.ts'
import { queue } from '../draw/commands.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { children, remember, type Parent, type Request, type particleFamily } from './compute/child.ts'
import { computed, cpuBoxes, type Burst } from './instances.ts'

function computedBoxes(burst: Burst, count: number, age: number, ordinal: number) {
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

export function drawParticles(
  renderer: Renderer,
  requests: readonly Request[],
  budget: number,
  lessMotion: boolean,
  family?: ReturnType<typeof particleFamily>,
) {
  let births: Map<string, number> | undefined
  if (family && (!budget || lessMotion)) family.pending.clear()
  for (const request of requests) submit(request)
  if (family?.pending.size && !lessMotion)
    for (const child of children(family.pending, family.tick, family.tickProgress))
      submit(child, child.parent, child.age)

  function submit(request: Request, parent?: Parent, childAge?: number) {
    const { file, time: sample, impact } = request
    const origin = impact.position3D
    if (!origin || (lessMotion && file.lessMotion === 'none')) return
    const time = lessMotion ? { ...sample, tick: sample.startTick, tickProgress: 0 } : sample
    const age = childAge ?? secondsFromTicks(time.tick - time.startTick + time.tickProgress)
    const desired = parent ? parent.count * (file.gpu?.count ?? file.count) : (file.gpu?.count ?? 0)
    const count = age >= 0 && age < file.life ? Math.min(budget, desired) : 0
    budget -= count
    const burst = { file, time, origin, ...(parent && { parent }) }
    let ordinal = parent?.ordinal ?? 0
    if (count && !parent) {
      const key = file.seed + ':' + time.startTick
      births ??= new Map()
      ordinal = births.get(key) ?? 0
      births.set(key, ordinal + 1)
      if (family && !lessMotion && file.gpu?.child)
        remember(family.pending, request, { file, count, ordinal }, family.lookup)
    }
    const rows = count ? computedBoxes(burst, count, age, ordinal) : parent ? undefined : cpuBoxes(burst)
    if (!rows) return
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
