import type { Garment3D, Panel3D } from '../recipe-outfit/outfit.ts'
import type { Mannequin3D } from '../garment-form/mannequin.ts'

type Station = Panel3D['along'][number]

/** Evaluate the room already occupied by an inner panel at an outer station. */
export function layerRoom(figure: Mannequin3D, garment: Garment3D, inner: Garment3D[]) {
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
      if (panel.on !== 'torso') return panel
      const along = panel.along.map((station) => {
        let ease = station.ease
        for (const layer of inner)
          for (const below of layer.panels) {
            if (below.on !== panel.on) continue
            const occupied = room(below, level(station))
            if (occupied > 0) ease = Math.max(ease, occupied + garment.thickness + layer.thickness)
          }
        return { ...station, ease }
      })
      return { ...panel, along }
    }),
  }
}
