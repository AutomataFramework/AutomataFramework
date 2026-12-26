import { spriteDraws } from '../sprites/submit.ts'
import { hasSprites, joinSprites, spriteBatch } from '../sprites/batch.ts'
import { loadFinishes, type Finish } from '../surfaces/finishes.ts'
import { groupBoxes } from '../surfaces/instances.ts'
import { loadModels3D, modelStore3D } from './load.ts'
import { type OpenStage, length3D, subtract3D, type Renderer } from '@automataframework/core'
import { defaultShot3D } from '../cameras/camera.ts'
import { type BatchStore3D, type Batch3D } from '../geometry/batches.ts'
import type { DrawList3D, FigureBatch3D } from './list.ts'
import { commands3D, sunlight } from './commands.ts'
import { worldUniforms } from '../surfaces/world.ts'
import { type Matrix4 } from '../geometry/matrix.ts'
import { channels3D } from '../surfaces/surfaces.ts'
import { meshSurface3D } from '../surfaces/mesh.ts'
import { shapes3D } from './shapes.ts'
export function drawing3D(renderer: Renderer, backend: BatchStore3D) {
  const surface = meshSurface3D(backend)
  const geometry = new Map<keyof typeof shapes3D, Batch3D['geometry']>()
  const models = modelStore3D(renderer, backend)
  const finishes = new Map<string, Finish>()
  const images = new Map<string, import('../geometry/batches.ts').TextureSource3D>()
  const sprite = spriteDraws(images, finishes)
  const pool: Batch3D[] = []
  const draws: Batch3D[] = []
  const drawing = renderer.shared(commands3D)
  return {
    async load(
      options: Pick<Parameters<OpenStage>[0], 'read' | 'manifest'>,
      definitions?: Parameters<typeof loadFinishes>[2],
    ) {
      await loadFinishes(options, finishes, definitions, images)
      for (const finish of finishes.values()) if (finish.shading) drawing.shading.add(finish.shading)
      for (const [id, model] of await loadModels3D(backend, surface, options)) models.set(id, model)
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
    list(projection: Matrix4, count: (name: string) => void): DrawList3D {
      draws.length = 0
      const raw: Batch3D[] = []
      const boxes = groupBoxes(projection)
      let batches = 0
      let sprites = false
      const faded: DrawList3D['faded'] = []
      for (let index = 0; index < drawing.count; index++) {
        const { shape, placement } = drawing.pool[index]!
        if (typeof shape !== 'string' && 'sprite' in shape) {
          sprites = true
          const command = {
            ...shape,
            sprite: {
              ...shape.sprite,
              position3D: placement.position3D,
              ...(placement.rotation3D && { rotation3D: placement.rotation3D }),
            },
          }
          const batch = sprite(command, index, drawing.sortingLayers, projection, drawing.light)
          const cards = spriteBatch.get(batch)!
          if (cards.blend && batch.shading !== 'raw') {
            faded.push({
              program: surface.program,
              draws: [batch],
              weight: 1,
              owner: cards.items[0]!.owner,
              distance: length3D(subtract3D(placement.position3D, drawing.shot.position3D)),
            })
          } else {
            if (batch.shading === 'raw') raw.push(batch)
            else if (!joinSprites(draws.at(-1), batch)) draws.push(batch)
          }
          count('sprite3D')
          continue
        }
        const finish = placement.material ? finishes.get(placement.material) : undefined
        const shading = placement.shading ?? finish?.shading
        const weight = (placement.fade ?? 1) * (finish?.opacity ?? 1)
        if (weight <= 0) continue
        const group: Batch3D[] = shading === 'raw' ? raw : weight < 1 ? [] : draws
        if (group !== draws && group !== raw) {
          faded.push({
            program: surface.program,
            draws: group,
            weight,
            owner: placement.owner ?? index + 1,
            distance: length3D(subtract3D(placement.position3D, drawing.shot.position3D)),
          })
        }
        const figure = typeof shape !== 'string' && 'root' in shape
        const light =
          shading && shading !== 'lit'
            ? drawing.light
            : (drawing.slot?.(figure ? shape.root : placement.position3D, figure, placement.material, drawing.light) ??
              drawing.light)
        function submit(prepared: Batch3D['geometry']) {
          const layer = prepared.layer ?? 0
          if (figure && !((shape.data.layerMask >>> layer) & 1)) return
          const batch = (pool[batches++] ??= { geometry: prepared, uniforms: new Float32Array(40) })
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
          if (finish)
            for (const [channel, value] of finish.tint.entries())
              batch.uniforms[32 + channel] = batch.uniforms[32 + channel]! * value
          if (typeof shape !== 'string' && 'world' in shape && shape.world)
            worldUniforms(shape.world, projection, batch.uniforms)
          if (figure) {
            const part: FigureBatch3D = { ...batch, ...shape.data, layer }
            if (prepared.regions) part.regionBuffer = prepared.regions
            group.push(part)
            count('figure3D')
          } else if (shape === 'box' && shading && !finish?.custom && weight === 1) boxes.add(group, batch, placement)
          else group.push(batch)
        }
        if (typeof shape !== 'string') {
          if ('parts' in shape) {
            for (const part of shape.parts) submit(part)
            continue
          }
          const model = models.get(shape.asset)
          if (!model) throw new Error('List ' + shape.asset + ' as a model3D asset in automata.json.')
          const requested = shape.surface ?? model.preferred
          const parts = model[requested]
          if (!parts)
            throw new Error(
              shape.asset +
                (requested === 'splat' ? ' has no splats in it.' : ' has no triangle mesh.') +
                ' Set the surface to "' +
                model.preferred +
                '".',
            )
          for (const part of parts) submit(part)
          count('model3D')
          continue
        }
        let prepared = geometry.get(shape)
        if (!prepared) {
          prepared = surface.prepare(shapes3D[shape]())
          geometry.set(shape, prepared)
        }
        submit(prepared)
        count(shape)
      }
      boxes.finish()
      const solid = { program: surface.program, background: channels3D(drawing.background), draws }
      const list = { projection, solid, faded, ...(raw.length && { raw }) }
      if (sprites) hasSprites.set(list, true)
      return list
    },
  }
}
