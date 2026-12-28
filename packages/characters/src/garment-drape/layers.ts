import { clamp } from '@automataframework/core'
import type { Garment3D, Panel3D } from '../recipe-outfit/outfit.ts'
import type { Mannequin3D } from '../garment-form/mannequin.ts'

/** Height of a boot shaft above the ankle. A negative drop raises its rim. */
export const bootRise = ({ along: [top] }: Panel3D) => 0.075 - (top!.drop ?? 0)

export function layerRoom(figure: Mannequin3D, garment: Garment3D, outer: Garment3D[]) {
  const tucked = new Set<string>()
  const panels = garment.panels.map((panel) => {
    const length = figure.crotch - figure.ankle
    const cuff = panel.along.at(-1)!
    if (!panel.on.startsWith('leg') || typeof cuff.at !== 'number') return panel
    const shaft = outer.flatMap((layer) => layer.panels).find((other) => other.on === panel.on.replace('leg', 'foot'))
    if (!shaft) return panel
    const rim = 1 - (bootRise(shaft) + 0.004) / length
    if (cuff.at < rim) return panel
    tucked.add(panel.id)
    const ease = Math.min(cuff.ease, garment.thickness)
    const start = clamp(rim - 0.09 / length, 0, cuff.at)
    const along = panel.along.filter((station) => Number(station.at) < start)
    along.push({ ...cuff, at: start }, { ...cuff, at: rim - 0.025 / length, ease }, { ...cuff, ease })
    return { ...panel, along }
  })
  const trims = garment.trims?.filter(
    (trim) => trim.kind !== 'cuff' || trim.edge === 'v0' || !trim.panels.every((id) => tucked.has(id)),
  )
  return { ...garment, panels, ...(trims && { trims }) }
}
