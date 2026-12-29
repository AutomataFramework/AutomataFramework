import { velocity, type Wind } from '../components/wind.ts'
import type { BoneRows, LoweredPass, RenderNode, SecondaryFigure, Stage3D } from '@automataframework/3d'
import type { GpuBuffer } from '@automataframework/core/render'
import { Vector3 } from 'three/webgpu'
import type { ClothSheet } from '../components/sheet.ts'
import { sheetColliders } from '../components/pose.ts'
import { skinned } from '../chains/proxies.ts'
import { fallback, panelRows, pinned } from './fallback.ts'
import { sheetStep, windAcceleration } from '../sheet-step/step.ts'

type Slot = {
  offsets: GpuBuffer
  binding: { slot: number; attribute: GpuBuffer['attribute'] }
  figure?: SecondaryFigure
  step?: ReturnType<typeof sheetStep>
  tick?: number
}

export function sheetNode(stage?: Pick<Stage3D, 'addFigureNode'>) {
  const lowered: LoweredPass[] = []
  const slots: Slot[] = []
  const active = new Map<SecondaryFigure, Slot>()
  const previous = new Set<SecondaryFigure>()
  const pending = new Map<SecondaryFigure, () => void>()
  const node: RenderNode = {
    name: 'cloth.sheet',
    reads: [],
    writes: [],
    compute: 'optional',
    when: (frame) => frame.quality !== 'low',
    build: () => ({}),
    update() {
      for (const run of pending.values()) run()
      pending.clear()
    },
    destroy() {
      reset()
      for (const slot of slots.splice(0)) slot.offsets.destroy()
    },
  }
  const view = stage?.addFigureNode?.(node, () => lowered)
  const owner = view?.owner
  owner?.globalUniforms.declare('clothWind', 'vec3')
  const air = new Vector3()
  function clear(slot: Slot) {
    slot.step?.destroy()
    delete slot.step
    delete slot.tick
    delete slot.figure
  }
  function reset() {
    active.clear()
    previous.clear()
    pending.clear()
    lowered.length = 0
    for (const slot of slots) clear(slot)
  }
  function release(figure: SecondaryFigure) {
    previous.delete(figure)
    active.delete(figure)
    pending.delete(figure)
    for (const slot of slots) if (slot.figure === figure) clear(slot)
  }
  function acquire(figure: SecondaryFigure, sheet: ClothSheet) {
    const reason = !owner || owner.gpu.api === 'webgl2' ? 'WebGL2' : view?.quality() === 'low' ? 'low quality' : ''
    let slot = slots.find((entry) => entry.figure === figure) ?? slots.find((entry) => !entry.figure)
    if (owner && !reason && !slot && slots.length < 4) {
      const offsets = owner.buffer('cloth.offsets', 'storage', new Float32Array(4096), 4)
      slot = { offsets, binding: { slot: slots.length, attribute: offsets.attribute } }
      slots.push(slot)
    }
    slot ??= slots.find((entry) => entry.figure && !previous.has(entry.figure) && !active.has(entry.figure))
    if (!owner || reason || !slot) {
      lowered.push({
        pass: node.name,
        from: sheet.panel,
        to: 'chains',
        reason: sheet.panel + ' on ' + figure.owner + ': ' + (reason || 'four sheets already active'),
      })
      release(figure)
      return
    }
    if (slot.figure !== figure) {
      clear(slot)
      slot.step = sheetStep(owner, sheet, slot.offsets)
      slot.figure = figure
    }
    active.set(figure, slot)
    return slot
  }
  return {
    reset,
    release,
    storage: (figure: SecondaryFigure) => active.get(figure)?.binding,
    begin() {
      previous.clear()
      for (const figure of active.keys()) previous.add(figure)
      active.clear()
      pending.clear()
      lowered.length = 0
    },
    panel(figure: SecondaryFigure, sheet: ClothSheet) {
      const indices = panelRows(figure, sheet)
      const data = new Float32Array(indices.length * 4)
      const point = new Vector3()
      let chains: ReturnType<typeof fallback> | undefined
      return (
        bones: BoneRows,
        tick: number,
        offsets: Float32Array,
        wind: Wind,
        quiet: boolean,
        objects: SecondaryFigure['colliders'],
      ) => {
        if (!active.size && !lowered.length && view) {
          const { speed, direction } = view.wind()
          const radians = (direction * Math.PI) / 180
          air.set(speed * Math.cos(radians), 0, speed * Math.sin(radians))
          view.owner.globalUniforms.set('clothWind', [air.x, 0, air.z])
        }
        const slot = acquire(figure, sheet)
        if (!slot) {
          chains ??= fallback(figure, sheet, indices)
          chains.step(
            bones,
            tick,
            offsets,
            (next) =>
              air
                .clone()
                .divideScalar(windAcceleration)
                .add(velocity(wind(next))),
            quiet,
            objects,
          )
          return chains.count
        }
        chains = undefined
        const last = slot.tick
        if (last === tick) return 0
        indices.forEach((spring, index) => {
          skinned(bones, figure.springs[spring]!, point)
          point.toArray(data, index * 4)
          data[index * 4 + 3] = pinned(sheet, index) ? -1 : (figure.rows?.[spring] ?? spring)
        })
        const restart = last === undefined || last > tick
        const start = restart ? tick : Math.max(tick - 3, last + 1)
        const surfaces = sheetColliders(figure, bones, objects)
        pending.set(figure, () => {
          const step = slot.step!
          step.prepare(data, surfaces, quiet, restart)
          for (let next = start; next <= tick; next++) step.run(next, wind(next))
          slot.tick = tick
        })
        return 0
      }
    },
  }
}
