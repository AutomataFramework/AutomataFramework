import {
  stageCards2D,
  type CardFrame2D,
  type StageCard2D,
  type StageImage2D,
  type Renderer,
  type SimulationView,
} from '@automataframework/core'
import type { GpuTexture, Quad } from '@automataframework/core/render'
import type { Occluder2D } from '../composition/types.ts'
import { orderCards } from '../composition/order.ts'
import { backgroundColor, started, stage2D } from '../renderer/renderer.ts'
import { gameArea, gameView } from '../camera/projection.ts'
import type { ModuleOptions2D } from './options.ts'
import { loadSpriteShaders } from '../renderer/shader.ts'
import { loadTextures } from '../draw/sprites.ts'
import { drawObjects } from '../draw/objects.ts'
import { drawTilemap2D } from '../draw/tiles.ts'
import type { Placed } from '../objects/resolve.ts'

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

export async function openScene(
  renderer: Renderer,
  options: ModuleOptions2D,
  images: { id: string; path: string }[],
  composed: boolean,
) {
  if (images.length) {
    if (!renderer.read) throw Error('Pass a read function to openRenderer to load the images in automata.json.')
    await loadTextures(renderer, images, renderer.read)
  }
  if (options.shaders?.length) await loadSpriteShaders(renderer, options.shaders)
  if (options.scene) started(renderer).drawScene = drawScene.bind(null, renderer)
  if (composed) connectCards(renderer, options)
}

function connectCards(renderer: Renderer, options: ModuleOptions2D) {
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
    const view = live.beforePresent?.(gameView(live)) ?? gameView(live)
    const { left, top, width, height } = view.area
    const scene = live.planes.scene
    const cards = live.pool.slice(0, live.used)
    cards.sort(orderCards)
    const first = cards.findIndex((item) => item.effect)
    if (first >= 0) {
      // A copy must see the finished look. Keep the remaining display cards in the same sorted order.
      const overlays = cards.splice(first)
      shared.compose = (name) => live.cards.pictures.run(live.cards.owner.targets.get(name), overlays, view)
    } else {
      delete shared.compose
      live.cards.pictures.trim()
    }
    live.counter.time('drawMs', live.now() - live.drawStart)
    return {
      front: Math.max(0, ...Array.from(live.planes.layers.values(), (layer) => layer.depth)),
      back: Math.min(0, ...Array.from(live.planes.layers.values(), (layer) => layer.depth)),
      area: { left: left / units, top: top / units, width: width / units, height: height / units },
      background: backgroundColor(renderer),
      cards: cards.map(card),
      lights: live.lights,
      occluders: live.occluders,
      atmosphere: scene?.atmosphere,
      filters: (scene?.filters as unknown as CardFrame2D['filters']) ?? options.filterList,
    }
  }
  shared.finish = () => {
    live.counter.frameDone()
    live.copyEdge?.()
  }
}

function drawScene(
  renderer: Renderer,
  simulation: SimulationView,
  objects: Placed[],
  tilemaps: readonly string[] = [],
) {
  for (const map of tilemaps) drawTilemap2D(renderer, map)
  started(renderer).lights = stageLights(renderer, objects)
  drawObjects(renderer, simulation, objects)
}

function stageLights(renderer: Renderer, objects: Placed[]) {
  const live = started(renderer)
  if (live.composed)
    live.occluders = objects.flatMap((item) => {
      const shape = item.components?.occluder2D as Occluder2D | undefined
      if (!shape || !item.visible) return []
      const layer = item.plane ? live.planes.layers.get(item.plane) : live.planes.player
      if (item.plane && !layer) throw Error('Unknown plane "' + item.plane + '".')
      const position3D = position(renderer, item.position2D.x, item.position2D.y, layer)
      return [
        {
          ...shape,
          position3D,
          rotation: (item.rotation * Math.PI) / 180,
          scale: item.scale / renderer.shared(stage2D).pixelsPerUnit,
        },
      ]
    })
  return objects.flatMap(({ components, position2D, plane, visible }) => {
    if (!visible) return []
    const component: unknown = components?.light3D
    if (!component) return []
    if (!live.composed) throw Error('Add module3D with a look to use light3D in a 2D scene.')
    const layer = plane ? live.planes.layers.get(plane) : live.planes.player
    if (plane && !layer) throw Error('Unknown plane "' + plane + '".')
    const position3D = position(renderer, position2D?.x ?? 0, position2D?.y ?? 0, layer)
    return [{ component, position3D }]
  })
}
