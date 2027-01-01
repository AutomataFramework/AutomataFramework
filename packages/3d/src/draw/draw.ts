import { posedRows } from './figure.ts'
import { lateDraws } from '../sprites/late.ts'
import { spriteDraws } from '../sprites/submit.ts'
import { hasSprites, joinSprites, spriteBatch } from '../sprites/batch.ts'
import { figureRows, figureOffset, batchFloats } from '../shaders/shared/layout.ts'
import { groupBoxes } from '../surfaces/instances.ts'
import { drawAssets3D } from './load/assets.ts'
import { length3D, subtract3D, type Renderer } from '@automataframework/core'
import { defaultShot3D } from '../cameras/camera.ts'
import { type BatchStore3D, type Batch } from '../geometry/batches.ts'
import type { DrawList, FigureBatch } from './list.ts'
import { commands3D, sunlight } from './commands.ts'
import { worldUniforms } from '../surfaces/world.ts'
import { channels3D } from '../geometry/colour.ts'
export function drawing3D(renderer: Renderer, backend: BatchStore3D) {
  const assets = drawAssets3D(renderer, backend)
  const { surface, images, finishes } = assets
  const sprite = spriteDraws(images, finishes)
  const pool: Batch[] = []
  const draws: Batch[] = []
  const drawing = renderer.shared(commands3D)
  return {
    load(options: Parameters<typeof assets.load>[1], definitions?: Parameters<typeof assets.load>[2]) {
      return assets.load(drawing, options, definitions)
    },
    begin() {
      drawing.slot = undefined
      drawing.contactPools.length = 0
      drawing.sortingLayers = []
      drawing.count = 0
      drawing.anonymous.clear()
      drawing.shot = defaultShot3D
      drawing.light = sunlight
      drawing.background = '#000000'
    },
    drawing,
    list(projection: DrawList['projection'], count: (name: string) => void): DrawList {
      draws.length = 0
      const raw: Batch[] = []
      const late = lateDraws(drawing.sortingLayers)
      const boxes = groupBoxes(projection)
      let batches = 0
      let sprites = false
      const faded: DrawList['faded'] = []
      for (let index = 0; index < drawing.count; index++) {
        const { shape, placement } = drawing.pool[index]!
        if (typeof shape !== 'string' && 'sprite' in shape) {
          sprites = true
          const batch = sprite(shape, placement, index, drawing.sortingLayers, projection, drawing.light)
          const cards = spriteBatch.get(batch)!
          if (cards.material?.afterFinish) late.add(placement, undefined, batch)
          else if (batch.shading === 'raw') raw.push(batch)
          else if (cards.blend) fade([batch], 1, cards.items[0]!.owner)
          else {
            if (cards.groundOrder) {
              // Keep opaque depth, owner and shadow writes. Restore only colour after the coplanar slot.
              const cover = { ...batch }
              spriteBatch.set(cover, { ...cards, items: cards.items.slice(), blend: true, castsShadow: false })
              fade([cover], 1, cards.items[0]!.owner)
            }
            if (!joinSprites(draws.at(-1), batch)) draws.push(batch)
          }
          count('sprite3D')
          continue
        }
        const finish = placement.material ? finishes.get(placement.material) : undefined
        const shading = placement.shading ?? finish?.shading
        const weight = (drawing.rig?.photo ? 1 : (placement.fade ?? 1)) * (finish?.opacity ?? 1)
        if (weight <= 0) continue
        const figure = typeof shape !== 'string' && 'root' in shape
        if (figure && placement.owner !== undefined) late.roots.set(placement.owner, shape.root)
        const after = finish?.file.afterFinish
        const early = shading === 'raw' ? raw : weight < 1 ? [] : draws
        const group = after ? late.add(placement, figure ? shape.root : undefined) : early
        if (!after && group !== draws && group !== raw) fade(group, weight, placement.owner ?? index + 1)
        function fade(batchesToDraw: Batch[], opacity: number, owner: number) {
          faded.push({
            program: surface.program,
            draws: batchesToDraw,
            weight: opacity,
            owner,
            distance: length3D(subtract3D(placement.position3D, drawing.shot.position3D)),
          })
        }
        const light =
          shading && shading !== 'lit'
            ? drawing.light
            : (drawing.slot?.(figure ? shape.root : placement.position3D, figure, placement.material, drawing.light) ??
              drawing.light)
        function submit(prepared: Batch['geometry']) {
          const layer = prepared.layer ?? 0
          if (figure && !((shape.data.layerMask >>> layer) & 1)) return
          const batch = (pool[batches++] ??= { geometry: prepared, uniforms: new Float32Array(batchFloats) })
          if (placement.material) batch.material = placement.material
          else delete batch.material
          if (placement.instanceUniforms) batch.instanceUniforms = placement.instanceUniforms
          else delete batch.instanceUniforms
          batch.geometry = prepared
          delete batch.instances
          if (shading) batch.shading = shading
          else delete batch.shading
          if (finish?.picture) batch.picture = finish.picture
          else delete batch.picture
          batch.opacity = weight
          batch.bark = placement.bark ?? false
          surface.draw(batch, placement, projection, light, index + 1)
          if (prepared.program?.pass === 'splat') batch.uniforms[figureRows.surface.w] = drawing.shot.near ?? 0.1
          if (finish)
            for (const [channel, value] of finish.tint.entries())
              batch.uniforms[figureOffset.tint + channel] = batch.uniforms[figureOffset.tint + channel]! * value
          if (typeof shape !== 'string' && 'world' in shape && shape.world)
            worldUniforms(shape.world, projection, batch.uniforms)
          if (typeof shape !== 'string' && 'boxes' in shape) shape.boxes(batch, projection)
          if (figure) {
            const part: FigureBatch = { ...batch, ...shape.data, layer }
            part.joints = posedRows.get(prepared) ?? part.joints
            if (prepared.regions) part.regionBuffer = prepared.regions
            group.push(part)
            count('figure3D')
          } else if (!after && shape === 'box' && shading && !finish?.custom && weight === 1)
            boxes.add(group, batch, placement)
          else group.push(batch)
        }
        if (typeof shape === 'string') {
          submit(assets.primitive(shape))
          count(shape)
        } else if ('boxes' in shape) submit(assets.primitive('box'))
        else if ('parts' in shape) shape.parts.forEach(submit)
        else {
          assets.parts(shape).forEach(submit)
          count('model3D')
        }
      }
      boxes.finish()
      const solid = { program: surface.program, background: channels3D(drawing.background), draws }
      const list = { projection, solid, faded, ...late.finish(), ...(raw.length && { raw }) }
      if (sprites) hasSprites.set(list, true)
      return list
    },
  }
}
