import { clamp } from '@automataframework/core'
import type { Garment3D, Panel3D } from '../recipe-outfit/outfit.ts'
import type { Mannequin3D } from '../garment-form/mannequin.ts'

/** Height of a boot shaft above the ankle. A negative drop raises its rim. */
export const bootRise = ({ along: [top] }: Panel3D) => 0.075 - (top!.drop ?? 0)
type Station = Panel3D['along'][number]

/** Evaluate the room already occupied by an inner panel at an outer station. */
export function layerRoom(figure: Mannequin3D, garment: Garment3D, inner: Garment3D[], outer: Garment3D[]) {
  const level = ({ at, drop = 0 }: Station) =>
    (typeof at === 'number' ? at : at === 'crotch' ? figure.crotch : figure.joint(at).y) - drop
  function room(panel: Panel3D, height: number) {
    for (let i = 1; i < panel.along.length; i++) {
      const low = panel.along[i - 1]!,
        high = panel.along[i]!
      const share = (height - level(low)) / (level(high) - level(low))
      if (share >= 0 && share <= 1) return low.ease + (high.ease - low.ease) * share
    }
    return 0
  }
  return {
    ...garment,
    panels: garment.panels.map((panel) => {
      if (panel.on.startsWith('leg')) {
        const foot = panel.on.replace('leg', 'foot')
        const boot = outer.flatMap((layer) => layer.panels).find((other) => other.on === foot)
        if (boot) {
          const cuff = panel.along.at(-1)!
          const top = boot.along[0]!
          if (typeof cuff.at === 'number' && (1 - cuff.at) * (figure.crotch - figure.ankle) < bootRise(boot)) {
            const ease = clamp(top.ease - garment.thickness, Math.min(garment.thickness, cuff.ease), cuff.ease)
            return { ...panel, along: panel.along.with(panel.along.length - 1, { ...cuff, ease }) }
          }
        }
      }
      if (panel.on !== 'torso' && panel.on !== 'band') return panel
      const along = panel.along.map((station) => {
        let ease = station.ease
        for (const layer of inner)
          for (const below of layer.panels) {
            if (below.on !== 'torso' && below.on !== 'band') continue
            const occupied = room(below, level(station))
            if (occupied > 0) ease = Math.max(ease, occupied + garment.thickness + layer.thickness)
          }
        return { ...station, ease }
      })
      return { ...panel, along }
    }),
  }
}
