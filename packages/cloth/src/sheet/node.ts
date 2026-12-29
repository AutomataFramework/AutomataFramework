import type { BoneRows, LoweredPass, RenderNode, SecondaryFigure, Stage3D } from '@automataframework/3d'
import type { GpuBuffer } from '@automataframework/core/render'
import { Vector3 } from 'three/webgpu'
import type { ClothSheet } from '../component.ts'
import { skinned } from '../chains/proxies.ts'
import { fallback, panelRows, pinned } from './fallback.ts'
import { sheetStep } from './step.ts'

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
  const pending: (() => void)[] = []
  const node: RenderNode = {
    name: 'cloth.sheet',
    reads: [],
    writes: [],
    compute: 'optional',
    when: (frame) => frame.quality !== 'low',
    build: () => ({}),
    update() {
      for (const run of pending.splice(0)) run()
    },
    destroy() {
      for (const slot of slots.splice(0)) {
        slot.step?.destroy()
        slot.offsets.destroy()
      }
      reset()
    },
  }
  const view = stage?.addFigureNode?.(node, () => lowered)
  const owner = view?.owner
  owner?.globalUniforms.declare('clothWind', 'vec3')
  let air = 0
  function reset() {
    active.clear()
    pending.length = lowered.length = 0
    for (const slot of slots) delete slot.figure
  }
  function release(figure: SecondaryFigure) {
    for (const slot of slots) if (slot.figure === figure) delete slot.figure
  }
  function acquire(figure: SecondaryFigure, sheet: ClothSheet) {
    const reason =
      !owner || owner.gpu.api === 'webgl2'
        ? 'WebGL2'
        : view?.quality() === 'low'
          ? 'low quality'
          : active.size >= 4
            ? 'four sheets already active'
            : ''
    if (!owner || reason) {
      lowered.push({
        pass: node.name,
        from: sheet.panel,
        to: 'chains',
        reason: sheet.panel + ' on ' + figure.owner + ': ' + reason,
      })
      release(figure)
      return
    }
    let slot =
      slots.find((entry) => entry.figure === figure) ??
      slots.find((entry) => !entry.figure || !active.has(entry.figure))
    if (!slot) {
      const offsets = owner.buffer('cloth.offsets', 'storage', new Float32Array(4096), 4)
      slot = { offsets, binding: { slot: slots.length, attribute: offsets.attribute } }
      slots.push(slot)
    }
    if (slot.figure !== figure) {
      slot.step?.destroy()
      slot.step = sheetStep(owner, sheet, slot.offsets)
      slot.figure = figure
      delete slot.tick
    }
    active.set(figure, slot)
    return slot
  }
  return {
    reset,
    release,
    storage: (figure: SecondaryFigure) => active.get(figure)?.binding,
    begin() {
      active.clear()
      pending.length = lowered.length = 0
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
        wind: (tick: number) => number,
        quiet: boolean,
        objects: SecondaryFigure['colliders'],
      ) => {
        if (!active.size && !lowered.length && view) {
          const { speed, direction } = view.wind()
          const radians = (direction * Math.PI) / 180
          air = speed * Math.cos(radians)
          view.owner.globalUniforms.set('clothWind', [air, 0, speed * Math.sin(radians)])
        }
        const slot = acquire(figure, sheet)
        if (!slot) {
          chains ??= fallback(figure, sheet, indices)
          chains.step(bones, tick, offsets, (next) => wind(next) + air, quiet, objects)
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
        pending.push(() => {
          const step = slot.step!
          step.prepare(data, objects.concat(figure.colliders), quiet, restart)
          for (let next = start; next <= tick; next++) step.run(next, wind(next))
          slot.tick = tick
        })
        return 0
      }
    },
  }
}
