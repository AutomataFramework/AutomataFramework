import type { QualityLevel, Renderer, View } from '@automataframework/core'
import type { Placed } from '../../objects/resolve.ts'
import { started } from '../../renderer/renderer.ts'
import { gameArea } from '../../camera/projection.ts'
import type { Frame } from './frame.ts'
import { lightPass } from './pass.ts'
import { receiver } from './receiver.ts'
import { radialShadowShader2D } from '../shaders/map.ts'
import { lightShader2D } from '../shaders/light.ts'

export function open(
  renderer: Renderer,
  collect: (item: Placed) => void,
  finish: (view: View, note: (message: string) => void) => Frame,
) {
  const live = started(renderer)
  const { cards, pixelArt } = live
  const notes = new Set<string>()
  const note = (message: string) => {
    if (!renderer.development || notes.has(message)) return
    notes.add(message)
    console.warn(message)
  }
  let pass: ReturnType<typeof lightPass> | undefined
  let level: QualityLevel | undefined
  let other: typeof cards.step
  const step: NonNullable<typeof cards.step> = {
    before() {
      other?.before()
      pass!.before()
    },
    after(picture) {
      return pass!.after(other?.after(picture) ?? picture)
    },
  }
  function destroy() {
    if (cards.step === step) cards.step = other
    pass?.destroy()
    pass = undefined
  }
  if (!live.composed) {
    live.warned = true
    cards.owner.programs.add([radialShadowShader2D, lightShader2D])
  }
  live.beforeObject = collect
  const previous = live.beforePresent
  live.beforePresent = (game) => {
    const { quality, caps, selection } = finish(
      { left: 0, top: 0, right: live.grid.width, bottom: live.grid.height },
      note,
    )
    if (level !== quality) destroy()
    if (cards.step === step) cards.step = other
    if (!live.composed && selection.drawn.length) {
      level = quality
      pass ??= lightPass(cards.owner, caps, pixelArt)
      pass.prepare(selection)
      other = cards.step
      cards.step = step
    }
    return previous?.(game) ?? game
  }
  return {
    destroy,
    eligible: receiver(live),
    place(plane?: string) {
      const layer = plane ? live.planes.layers.get(plane) : live.layer
      const area = gameArea(live, layer?.parallax)
      return { area, plane: layer?.order ?? 0, zoom: live.grid.width / area.width, pixelArt }
    },
  }
}
