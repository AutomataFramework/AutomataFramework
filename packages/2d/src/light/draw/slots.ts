import { programGeometry, setInputs, type GpuTexture, type RenderTexture } from '@automataframework/core/render'
import { Color, Mesh, Scene, OrthographicCamera } from 'three/webgpu'
import { flatView, gameArea } from '../../camera/projection.ts'
import type { Card } from '../../composition/order.ts'
import type { started } from '../../renderer/renderer.ts'
import { groundShadowShader2D } from '../shaders/ground.ts'
import { setCone } from '../model/uniforms.ts'
import { groundFrame } from '../model/feet.ts'
import type { Caster, Selection } from './frame.ts'

type Stage = ReturnType<typeof started>
function sheet(atlas: GpuTexture, area: ReturnType<typeof gameArea>, plane: number, order: number): Card {
  const { left, top, width, height } = area
  return {
    picture: { atlas, width, height, left: 0, share: 1 },
    x: left + width / 2,
    y: top + height / 2,
    layer: { order: plane, depth: 0 },
    scaleX: 1,
    scaleY: 1,
    rotation: 0,
    alpha: 1,
    tint: 0xffffff,
    cutout: 0,
    order,
    shader: undefined,
    options: { shading: 'unlit', castsShadow: false },
  }
}

function bounds(card: Card): number[][] {
  if (card.effect && 'children' in card.effect) return card.effect.children.flatMap(bounds)
  const x = (card.picture.width * card.scaleX) / 2,
    y = (card.picture.height * card.scaleY) / 2
  const cosine = Math.cos(card.rotation),
    sine = Math.sin(card.rotation)
  return [-x, x].flatMap((u) => [-y, y].map((v) => [card.x + u * cosine - v * sine, card.y + v * cosine + u * sine]))
}

function suppressCasters(pool: Card[], casters: Caster[]) {
  const matched = new Set<Card>()
  for (const item of casters) if (!item.hand && item.card) matched.add(item.card)
  for (const { hand, index, card, plane } of casters) {
    if (!hand || !card) continue
    for (let i = index; i < pool.length; i++) {
      const sprite = pool[i]!
      if (
        !matched.has(sprite) &&
        (sprite.layer?.order ?? 0) === plane &&
        sprite.picture === card.picture &&
        Math.abs(sprite.x - card.x) < 1e-4 &&
        Math.abs(sprite.y - card.y) < 1e-4
      ) {
        matched.add(sprite)
        break
      }
    }
  }
  for (const [index, sprite] of pool.entries())
    if (matched.has(sprite)) pool[index] = { ...sprite, options: { ...sprite.options, castsShadow: false } }
}

export function shadowSlots(stage: Stage, strip: GpuTexture, grid: () => Stage['grid']) {
  const { owner } = stage.cards,
    { renderer } = owner
  const { material } = owner.programs.program(groundShadowShader2D)
  const geometry = programGeometry('sprite2D')
  const camera = new OrthographicCamera()
  const targets: RenderTexture[] = []
  const meshes: Mesh[] = []
  const scenes: Scene[] = []
  let count = 0,
    used = 0
  let original: Card[] | undefined
  let originalCount = 0
  function target(width: number, height: number, depth: boolean) {
    const index = used++,
      old = targets[index]
    if (old?.width === width && old.height === height && old.target.depthBuffer === depth) return old
    old?.destroy()
    return (targets[index] = owner.renderTexture('ground shadow', { width, height, depth, colour: 'rgba8unorm' }))
  }
  function group(card: Card, zoom: number) {
    const points = bounds(card)
    if (!points.length) return
    const xs = points.map((point) => point[0]!),
      ys = points.map((point) => point[1]!)
    const left = Math.min(...xs),
      top = Math.min(...ys)
    const area = { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top }
    if (!area.width || !area.height) return
    const image = target(Math.ceil(area.width * zoom), Math.ceil(area.height * zoom), false)
    renderer.setRenderTarget(image.target)
    renderer.clear()
    stage.cards.pictures.run(image.texture, [card], flatView(area))
    return sheet(image.texture, area, 0, 0)
  }
  function project(caster: Caster, scene: Scene, calculate: ReturnType<typeof groundFrame>) {
    const { zoom, shadow, plane } = caster
    const card = caster.card?.effect ? group(caster.card, zoom) : caster.card
    if (!card) return
    const { picture, scaleX, scaleY, rotation } = card
    const view = gameArea(stage, caster.card?.layer?.parallax)
    const width = Math.abs(picture.width * scaleX) * zoom,
      height = Math.abs(picture.height * scaleY) * zoom
    const [across, down] = shadow.anchor ?? [0.5, 1]
    const dx = (across - 0.5) * width,
      dy = (down - 0.5) * height
    const x = (card.x - view.left) * zoom + dx * Math.cos(rotation) - dy * Math.sin(rotation)
    const y = (card.y - view.top) * zoom + dy * Math.cos(rotation) + dx * Math.sin(rotation)
    const feet = { x, y, width, height, plane, pixelArt: stage.pixelArt }
    const { silhouettes, blob } = calculate(
      feet,
      shadow.maximumLength ? { ...shadow, maximumLength: shadow.maximumLength * zoom } : shadow,
    )
    const { left, share } = picture
    const region = [
      scaleX < 0 ? left + share : left,
      scaleY < 0 ? 1 : 0,
      scaleX < 0 ? -share : share,
      scaleY < 0 ? -1 : 1,
    ]
    const faceWidth = strip.description.width / 4
    const surface = grid()
    for (const part of blob ? [...silhouettes, blob] : silhouettes) {
      const mesh = (meshes[count] ??= new Mesh(geometry, material))
      count++
      mesh.frustumCulled = false
      scene.add(mesh)
      const beam = new Float32Array(4)
      const lamp = part.light && 'radius' in part.light ? part.light : undefined
      if (lamp) setCone(beam, 0, lamp)
      const threshold = part === blob ? -1 : (shadow.cutout ?? (card.cutout || 0.5))
      const falloff = lamp?.falloff === 'none' ? 2 : lamp?.falloff === 'linear' ? 1 : 0
      setInputs(mesh, {
        picture: picture.atlas,
        region,
        strip,
        beam,
        top: part.corners.slice(0, 4),
        bottom: part.corners.slice(4),
        surface: [surface.width, surface.height, faceWidth, lamp?.bands ?? 0],
        strength: [part.base, part.fade, threshold, falloff],
        lamp: lamp ? [lamp.x, lamp.y, lamp.radius, part.row] : [0, 0, 0, -1],
      })
    }
  }
  function restore() {
    if (!original) return
    stage.used = originalCount
    stage.pool = original
    original = undefined
  }
  return {
    prepare(frame: Selection, images?: WeakMap<GpuTexture, import('@automataframework/core').StageImage2D>) {
      const { width, height } = grid()
      count = used = 0
      const { slots } = frame
      scenes.length = slots.length
      originalCount = stage.used
      original = stage.pool
      stage.pool = original.slice(0, stage.used)
      if (images) suppressCasters(stage.pool, slots.flat())
      const inserts = slots.map((items, index) => {
        const scene = (scenes[index] ??= new Scene())
        scene.clear()
        const first = items[0]!
        const card = sheet(
          target(width, height, true).texture,
          gameArea(stage, first.card?.layer?.parallax),
          first.plane,
          first.shadow.order ?? 0,
        )
        if (images) {
          const atlas = card.picture.atlas
          images.set(atlas, { width, height, bytes: new Uint8Array(), target: atlas, groundShadow: true })
          card.layer = first.card?.layer
        }
        return { card, index: Math.min(...items.map((item) => item.index)) }
      })
      for (const entry of inserts.toSorted((a, b) => b.index - a.index)) stage.pool.splice(entry.index, 0, entry.card)
      stage.used += slots.length
    },
    draw(frame: Selection) {
      const calculate = groundFrame(frame, strip.description.width)
      const previous = renderer.getRenderTarget(),
        alpha = renderer.getClearAlpha(),
        colour = renderer.getClearColor(new Color())
      try {
        renderer.setClearColor(0, 0)
        for (const [index, scene] of scenes.entries()) {
          for (const item of frame.slots[index]!) project(item, scene, calculate)
          renderer.setRenderTarget(targets[index]!.target)
          renderer.render(scene, camera)
        }
      } finally {
        renderer.setRenderTarget(previous)
        renderer.setClearColor(colour, alpha)
      }
    },
    restore,
    destroy() {
      restore()
      for (const image of targets) image.destroy()
      for (const mesh of meshes) mesh.dispatchEvent({ type: 'dispose' })
      geometry.dispose()
    },
  }
}
