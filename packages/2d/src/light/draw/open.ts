import { stageCards2D, type QualityLevel, type Renderer, type View } from '@automataframework/core'
import type { Placed } from '../../objects/resolve.ts'
import { tilemap2D } from '../../scene/tilemap.ts'
import { started, stage2D } from '../../renderer/renderer.ts'
import { gameArea, type PictureView } from '../../camera/projection.ts'
import type { Card } from '../../composition/order.ts'
import { groundShadowShader2D } from '../shaders/ground.ts'
import { shadowSlots } from './slots.ts'
import { stageLamps } from '../model/lamps.ts'
import type { StageLook } from '../model/sources.ts'
import type { Frame } from './frame.ts'
import { lightPass, shadowMap } from './pass.ts'
import { hasReceiver } from './receiver.ts'
import { radialShadowShader2D } from '../shaders/map.ts'
import { lightShader2D } from '../shaders/light.ts'

export function open(
  renderer: Renderer,
  collect: (item: Placed, index: number, card?: Card) => void,
  finish: (view: View, note: (message: string) => void, look?: StageLook) => Frame,
  lightScale: () => number,
) {
  const live = started(renderer)
  const { cards, pixelArt } = live
  const size = (pixels: number) => (pixelArt || live.composed ? pixels : Math.max(1, Math.round(pixels * lightScale())))
  const grid = () => ({ width: size(live.grid.width), height: size(live.grid.height) })
  const notes = new Set<string>()
  const note = (message: string) => {
    if (!renderer.development || notes.has(message)) return
    notes.add(message)
    console.warn(message)
  }
  let pass: ReturnType<typeof lightPass> | undefined
  let map: ReturnType<typeof shadowMap> | undefined
  let ground: ReturnType<typeof shadowSlots> | undefined
  let level: QualityLevel | undefined
  let view: PictureView
  let other: typeof cards.step
  const step: NonNullable<typeof cards.step> = {
    before() {
      other?.before()
      pass!.before()
    },
    after(picture) {
      return pass!.after(other?.after(picture) ?? picture, view)
    },
  }
  function destroy() {
    if (cards.step === step) cards.step = other
    ground?.destroy()
    map?.destroy()
    ground = map = undefined
    pass?.destroy()
    pass = undefined
  }
  cards.owner.programs.add([radialShadowShader2D, groundShadowShader2D])
  if (!live.composed) {
    live.warned = true
    cards.owner.programs.add([lightShader2D])
  }
  const { pool, drawn } = live
  live.drawn = (item, first) => {
    drawn?.(item, first)
    const fields = item.components
    const index = fields?.group2D ? live.used - 1 : first + Number(!!fields?.shape2D) + Number(!!fields?.backBuffer2D)
    const picture = fields?.group2D || fields?.sprite2D || fields?.clip2D
    collect(item, index, live.pool === pool && picture && index < live.used ? pool[index] : undefined)
  }
  const previous = live.beforePresent
  if (live.composed) {
    const shared = renderer.shared(stageCards2D)
    const read = shared.read!
    shared.readLit = (look) => {
      const local = live.lights.filter(({ component }) => (component as { type: string }).type !== 'sun')
      const { quality, caps, selection } = finish(
        { left: 0, top: 0, right: live.grid.width, bottom: live.grid.height },
        note,
        { ...look, available: look.available - local.length },
      )
      if (quality !== level) destroy()
      level = quality
      if (!selection.drawn.length) return read()
      const lamps = stageLamps(
        selection,
        gameArea(live),
        live.grid.width,
        renderer.shared(stage2D).pixelsPerUnit,
        live.planes.layers,
      )
      if (!lamps.lamps.length && !selection.slots.length) return read()
      map ??= shadowMap(cards.owner, caps)
      map.draw(selection.rows)
      try {
        if (selection.slots.length) {
          ground ??= shadowSlots(live, map.strip, grid)
          ground.prepare(selection, shared.images)
          ground.draw(selection)
        }
        const frame = read()
        if (lamps.lamps.length)
          frame.radial = {
            ...lamps,
            strip: map.strip,
            pixelArt,
            softSamples: caps.softSamples,
            maximumPenumbra: caps.maximumPenumbra,
          }
        return frame
      } finally {
        ground?.restore()
      }
    }
  } else
    live.beforePresent = (game) => {
      const { quality, caps, selection } = finish(
        { left: 0, top: 0, right: size(live.grid.width), bottom: size(live.grid.height) },
        note,
      )
      if (level !== quality) destroy()
      if (cards.step === step) cards.step = other
      view = previous?.(game) ?? game
      if (selection.drawn.length && (selection.slots.length || hasReceiver(live))) {
        level = quality
        pass ??= lightPass(live, caps, grid, renderer)
        pass.prepare(selection)
        other = cards.step
        cards.step = step
      }
      return view
    }
  return {
    destroy,
    maximum: cards.owner.gpu.limits.maxTextureSize,
    hand(id: string, at: { x: number; y: number; scale: number; rotation: number; zoom: number }) {
      const picture = live.textures.get(id)
      const index = live.used
      if (!picture) return { index }
      const scale = at.scale / at.zoom
      const area = gameArea(live, live.layer?.parallax)
      const x = area.left + at.x / at.zoom + (picture.width * scale) / 2,
        y = area.top + at.y / at.zoom + (picture.height * scale) / 2
      return {
        index,
        card: {
          picture,
          x,
          y,
          scaleX: scale,
          scaleY: scale,
          layer: live.layer,
          rotation: (at.rotation * Math.PI) / 180,
          cutout: 0,
          order: 0,
          tint: 0xffffff,
          alpha: 1,
          shader: undefined,
        },
      }
    },
    map: (id: string) => live.content!(tilemap2D, id),
    place(plane?: string) {
      const layer = plane ? live.planes.layers.get(plane) : live.layer
      const area = gameArea(live, layer?.parallax)
      return { area, plane: layer?.order ?? 0, zoom: size(live.grid.width) / area.width, pixelArt }
    },
  }
}
