import {
  stageCards2D,
  type CardFrame2D,
  type StageCard2D,
  type StageImage2D,
  type Renderer,
  type SimulationView,
  type Shading,
  type ShaderModule,
  type FilterEntry,
  type ScreenFilter,
} from '@automataframework/core'
import type { GpuTexture, Quad } from '@automataframework/core/render'
import { backgroundColor, started, stage2D } from '../renderer/renderer.ts'
import { gameArea } from '../camera/projection.ts'
import { sceneObjects } from '../scene/subjects.ts'

function position(renderer: Renderer, x: number, y: number, layer: Quad['layer']) {
  const live = started(renderer)
  const main = gameArea(live)
  const plane = gameArea(live, layer?.parallax)
  return renderer
    .shared(stage2D)
    .stageToWorld({ x: x + main.left - plane.left, y: y + main.top - plane.top }, layer?.depth)
}

function straightImage(atlas: GpuTexture): StageImage2D {
  const { width, height } = atlas.description
  const bytes = new Uint8Array((atlas.texture.image as { data: Uint8Array }).data)
  for (let offset = 0; offset < bytes.length; offset += 4) {
    const alpha = bytes[offset + 3]!
    if (alpha === 255 || !alpha) continue
    for (let index = offset; index < offset + 3; index++)
      bytes[index] = Math.min(255, Math.round((bytes[index]! * 255) / alpha))
  }
  return { width, height, bytes }
}

export function connectCards(
  renderer: Renderer,
  options: {
    shading?: Shading
    shaders?: readonly ShaderModule[]
    filters?: readonly ScreenFilter[]
    filterList?: readonly FilterEntry[]
  },
) {
  const live = started(renderer)
  const stage = renderer.shared(stage2D)
  const shared = renderer.shared(stageCards2D)
  const images = new WeakMap<GpuTexture, StageImage2D>()
  function image(atlas: GpuTexture) {
    if (!images.has(atlas)) images.set(atlas, straightImage(atlas))
    return images.get(atlas)!
  }
  const units = stage.pixelsPerUnit
  function card(quad: Quad): StageCard2D {
    const { layer, picture, rotation, tint, alpha, cutout, options: style } = quad
    const atlas = image(picture.atlas)
    const mode = style?.shading ?? options.shading ?? 'unlit'
    const shading = mode === 'lit' && layer?.receivesLight === false ? 'unlit' : mode
    const normal = shading === 'lit' && live.textures.get(style?.normalMap ?? picture.atlas.name + '-normal')
    const width = atlas.width * picture.share
    return {
      layer: layer?.order ?? 0,
      image: atlas,
      picture: picture.atlas.name,
      normal: normal ? image(normal.atlas) : undefined,
      position3D: position(renderer, quad.x, quad.y, layer),
      rotation,
      size: [(quad.scaleX * picture.width) / width, (quad.scaleY * picture.height) / atlas.height],
      options: {
        ...style,
        pivot: [0.5, 0.5],
        flipX: false,
        flipY: false,
        pixelsPerUnit: units,
        order: quad.order,
        shading,
        cutout,
        alpha,
        filter: picture.atlas.description.filter ?? 'nearest',
        castsShadow: style?.castsShadow ?? layer?.castsShadow ?? false,
        colour: '#' + tint.toString(16).padStart(6, '0'),
      },
    }
  }
  live.composed = true
  shared.stage = stage
  shared.shaders = options.shaders ?? []
  shared.filters = options.filters ?? []
  shared.read = () => {
    const { left, top, width, height } = gameArea(live)
    const scene = live.planes.scene
    const cards = live.pool.slice(0, live.used)
    cards.sort((a, b) => (a.layer?.order ?? 0) - (b.layer?.order ?? 0) || a.order - b.order)
    live.counter.time('drawMs', live.now() - live.drawStart)
    return {
      front: Math.max(0, ...Array.from(live.planes.layers.values(), (layer) => layer.depth)),
      back: Math.min(0, ...Array.from(live.planes.layers.values(), (layer) => layer.depth)),
      area: { left: left / units, top: top / units, width: width / units, height: height / units },
      background: backgroundColor(renderer),
      cards: cards.map(card),
      lights: live.lights,
      atmosphere: scene?.atmosphere,
      filters: (scene?.filters as unknown as CardFrame2D['filters']) ?? options.filterList,
    }
  }
  shared.finish = () => {
    live.counter.frameDone()
    live.copyEdge?.()
  }
}

export function stageLights(renderer: Renderer, simulation: SimulationView) {
  const live = started(renderer)
  const scene = live.planes.scene
  if (!scene) return []
  return sceneObjects(simulation, scene).flatMap(({ components, position2D, plane }) => {
    const component: unknown = (components as Readonly<Record<string, unknown>> | undefined)?.light3D
    if (!component) return []
    if (!live.composed) throw Error('Add module3D with a look to use light3D in a 2D scene.')
    const layer = plane ? live.planes.layers.get(plane) : live.planes.player
    if (plane && !layer) throw Error('Unknown plane "' + plane + '".')
    const position3D = position(renderer, position2D?.x ?? 0, position2D?.y ?? 0, layer)
    return [{ component, position3D }]
  })
}
