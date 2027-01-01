import { distance3D, length3D, type Vector3D } from '@automataframework/core'
import { paintedVertices, withoutTint } from '../geometry/vertex-colour.ts'
import { attachment } from '../geometry/attachment.ts'
import type { Batch, Geometry } from '../geometry/batches.ts'
import type { DrawList } from '../draw/list.ts'
import type { CameraView } from '../cameras/camera.ts'
import { passOf } from '../material-draw/passes/chain.ts'
import { meshLevels } from '../draw/load/levels.ts'
import { modelColumn, origin3D } from '../figure-draw/render/shared.ts'
import { batchStencil } from '../figure-draw/render/geometry.ts'
import { figureOffset } from '../shaders/shared/layout.ts'
import { pickLevel } from './pick.ts'

export const detailMask = attachment<Batch, number>()
type Blend = { from: number; to: number; step: number }
const frames = 8

export function blendLevel(prior: Blend | undefined, target: number, snap = false): Blend {
  if (!prior || snap) return { from: target, to: target, step: 0 }
  const { from, to, step } = prior
  if (from === to) return target === from ? prior : { from, to: target, step: 1 }
  // Keep the same side of the Bayer pattern on reversal.
  const next = step + (target === from ? -1 : 1)
  if (next === 0 || next === frames) return blendLevel(undefined, next ? to : from)
  return { from, to, step: next }
}

type Frame = { draws: DrawList; camera: CameraView; height: number }
type Selection = { passes(): { detailLevels: boolean }; lessMotion(): boolean }
export function detailFrame(frame: Frame, selection: Selection, previous?: ReturnType<typeof detailView>) {
  if (!selection.passes().detailLevels) return undefined
  const view = previous ?? detailView()
  view.apply(frame, selection.lessMotion())
  return view
}

export function detailView() {
  let previous = new Map<Geometry, Map<number, Blend>>()
  let eye: Vector3D | undefined
  const restore: (() => void)[] = []

  function apply({ draws, camera, height }: Frame, lessMotion: boolean) {
    const current = new Map<Geometry, Map<number, Blend>>()
    const movement = eye ? distance3D(eye, camera.position3D) : 0
    eye = { ...camera.position3D }
    function expand(batch: Batch) {
      const { geometry, uniforms } = batch
      const chain = meshLevels.get(geometry)
      if (!chain) return [batch]
      const { levels, radius } = chain
      const owner = uniforms[figureOffset.owner]!
      const position = origin3D(draws.projection, batch)
      const scale = Math.max(...[0, 4, 8].map((column) => length3D(modelColumn(draws.projection, uniforms, column))))
      const target = pickLevel(true, camera, height, position, radius, levels, scale)
      const snap = lessMotion || movement > Math.max(radius * scale, distance3D(position, camera.position3D) / 2)
      const state = blendLevel(previous.get(geometry)?.get(owner), target, snap)
      let instances = current.get(geometry)
      if (!instances) current.set(geometry, (instances = new Map()))
      instances.set(owner, state)
      function draw(level: number, mask: number) {
        const selected = levels[level]!.geometry
        const copy = {
          ...batch,
          geometry:
            geometry === levels[0]!.geometry
              ? selected
              : withoutTint(selected, !!paintedVertices.get(geometry.vertices)),
        }
        const pass = passOf.get(batch)
        if (pass) passOf.set(copy, pass)
        const stencil = batchStencil.get(batch)
        if (stencil) batchStencil.set(copy, stencil)
        if (mask) detailMask.set(copy, mask)
        return copy
      }
      const alpha = state.step / frames
      return alpha ? [draw(state.from, -alpha), draw(state.to, alpha)] : [draw(state.to, 0)]
    }
    for (const group of [draws.solid, ...draws.faded, ...(draws.late ?? [])]) {
      const original = group.draws
      if (!original.some((batch) => meshLevels.get(batch.geometry))) continue
      restore.push(() => {
        group.draws = original
      })
      group.draws = original.flatMap(expand)
    }
    previous = current
  }
  function release() {
    for (const reset of restore.splice(0)) reset()
  }
  return { apply, release }
}
