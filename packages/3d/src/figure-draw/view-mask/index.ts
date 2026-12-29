import { distance3D } from '@automataframework/core'
import { BufferGeometry } from 'three/webgpu'
import type { Shot, ShotMask } from '../../cameras/camera.ts'
import type { Batch, Geometry } from '../../geometry/batches.ts'
import type { DrawList } from '../../draw/list.ts'
import { attachment } from '../../geometry/attachment.ts'
import { actors } from './actors.ts'

const masks = attachment<Batch, { mask: ShotMask; head: number }>()

export function maskView(draws: DrawList, { mask, position3D }: Shot) {
  const near = mask && distance3D(position3D, mask.pivot3D) <= mask.within
  for (const group of [draws.solid, ...draws.faded, ...(draws.late ?? []), { draws: draws.raw ?? [] }]) {
    for (const batch of group.draws) {
      const actor = batch.joints && actors.get(batch.joints)
      if (near && actor?.subject === mask.subject) masks.set(batch, { mask, head: actor.head })
      else masks.delete(batch)
    }
  }
}

function hidden(source: Geometry, mask: ShotMask, head: number, point: number) {
  const { skin, layer, regions } = source
  const region = regions?.[point] ?? 0
  if (mask.regions.includes(region) || (mask.hair && (layer === 31 || region === 5))) return true
  if (!mask.headwear || head < 0 || !skin || !(region >= 17 || (layer && layer < 31))) return false
  const joints = new Uint32Array(skin.buffer, skin.byteOffset + point * 32, 4)
  for (let channel = 0; channel < 4; channel++)
    if (joints[channel] === head && skin[point * 8 + 4 + channel]! >= 0.5) return true
  return false
}

type Selection = { key: string; source: Geometry; view: BufferGeometry | undefined }
const selections = attachment<BufferGeometry, Selection>()

// Splats are already grouped by region. A mesh may share one primitive across the whole body.
export function viewGeometry(batch: Batch | undefined, geometry: BufferGeometry, shadow = false) {
  const selection = batch && masks.get(batch)
  if (!batch || !selection || shadow) return geometry
  const { head, mask } = selection
  const source = batch.geometry
  const key = [head, mask.hair, mask.headwear, ...mask.regions].join('/')
  const previous = selections.get(geometry)
  if (previous?.key === key && previous.source === source) return previous.view
  if (previous?.view && previous.view !== geometry) previous.view.dispose()
  let view: BufferGeometry | undefined = geometry
  if (source.program?.pass === 'splat') {
    if (hidden(source, mask, head, 0)) view = undefined
  } else {
    const count = geometry.index?.count ?? geometry.getAttribute('position').count
    const kept: number[] = []
    for (let corner = 0; corner < count; corner += 3) {
      const triangle = [0, 1, 2].map((i) => geometry.index?.getX(corner + i) ?? corner + i)
      if (!triangle.some((point) => hidden(source, mask, head, point))) kept.push(...triangle)
    }
    if (!kept.length) view = undefined
    else if (kept.length !== count) {
      view = new BufferGeometry()
      for (const [name, attribute] of Object.entries(geometry.attributes)) view.setAttribute(name, attribute)
      view.setIndex(kept)
    }
  }
  if (!previous)
    geometry.addEventListener('dispose', () => {
      const selected = selections.get(geometry)?.view
      if (selected && selected !== geometry) selected.dispose()
      selections.delete(geometry)
    })
  selections.set(geometry, { key, source, view })
  return view
}
