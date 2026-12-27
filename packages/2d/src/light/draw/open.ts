import type { Renderer, View } from '@automataframework/core'
import type { Placed } from '../../objects/resolve.ts'
import { started } from '../../renderer/renderer.ts'
import { gameArea } from '../../camera/projection.ts'

export function open(renderer: Renderer, collect: (item: Placed) => void, finish: (view: View) => void) {
  const live = started(renderer)
  live.beforeObject = collect
  const previous = live.beforePresent
  live.beforePresent = (game) => {
    finish({ left: 0, top: 0, right: live.grid.width, bottom: live.grid.height })
    return previous?.(game) ?? game
  }
  return (plane?: string) => {
    const layer = plane ? live.planes.layers.get(plane) : live.layer
    const area = gameArea(live, layer?.parallax)
    return { area, plane: layer?.order ?? 0, zoom: live.grid.width / area.width }
  }
}
