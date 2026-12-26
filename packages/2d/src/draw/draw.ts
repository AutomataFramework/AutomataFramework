import {
  type Entity,
  type Renderer,
  feelParticles,
  particlesAt2D,
  type QuadOptions,
  clipPictures2D,
  type SimulationView,
  type TraitDefinition,
  type PrepareSystem,
  group,
  position2D,
  trait,
} from '@automataframework/core'
import { drawCircle2D, drawRect2D } from './shapes.ts'
import { drawOnPlane2D, started } from '../renderer/renderer.ts'
import { placeOf } from '../renderer/position.ts'
import { drawSpriteAt, drawSprite2D } from './sprites.ts'
import { drawText2D } from './text.ts'

/**
 * A picture from `automata.json` on a thing, drawn at its `position2D` as `drawSprite2D` draws it: the top left corner.
 * `frame` -1 is the whole picture; 0, 1, 2 is a cell of a row of pictures.
 */
const spriteFields = { id: '', scale: 1, rotation: 0, flipX: false as boolean, alpha: 1, frame: -1 }
export const sprite2D: TraitDefinition<typeof spriteFields> = trait('sprite2D', spriteFields)

export const plane2D: TraitDefinition<{ id: string }> = trait('plane2D', { id: '' })

type Style = Omit<QuadOptions, 'frame' | 'flipX' | 'alpha'>
export const spriteStyle2D: TraitDefinition<() => Style> = trait('spriteStyle2D', (): Style => ({}))

/**
 * A filled shape on a thing: `kind` 'rect' fills `width` by `height` from its `position2D` (the top left corner), and
 * 'circle' fills `radius` around it (the middle), as `drawRect2D` and `drawCircle2D` do.
 */
const shapeFields = { kind: 'rect' as 'rect' | 'circle', width: 0, height: 0, radius: 0, color: '#ffffff' }
export const shape2D: TraitDefinition<typeof shapeFields> = trait('shape2D', shapeFields)
/** Words on a thing, drawn at its `position2D` as `drawText2D` draws them. */
const labelFields = { text: '', size: 16, color: '#ffffff', align: 'left' as 'left' | 'center' | 'right' }
export const label2D: TraitDefinition<typeof labelFields> = trait('label2D', labelFields)

/**
 * Draws every thing that has a `position2D` and a `shape2D`, `sprite2D` or `label2D`, in the order the things were
 * made, and on each its shape, then its picture, then its words (Facade over the draw calls). A game that only shows
 * things needs no `draw` of its own; one that also draws by hand still can.
 */
export function drawEntities2D(simulation: SimulationView, renderer: Renderer): void {
  for (const entity of simulation.query(position2D)) {
    const plane = entity.get(plane2D)?.id
    if (plane) drawOnPlane2D(renderer, plane, () => drawEntity(simulation, renderer, entity))
    else drawEntity(simulation, renderer, entity)
  }
}

function drawEntity(simulation: SimulationView, renderer: Renderer, entity: Entity) {
  const live = started(renderer)
  const first = live.used
  const form = entity.get(shape2D)
  if (form !== undefined) {
    if (form.kind === 'circle') drawCircle2D(renderer, entity, form.radius, form.color)
    else drawRect2D(renderer, entity, form.width, form.height, form.color)
  }
  const picture = entity.get(sprite2D)
  if (picture !== undefined) {
    const at = placeOf(renderer, entity, () => entity.get(sprite2D))
    for (const frame of clipPictures2D(simulation, entity, picture.id, renderer))
      drawSpriteAt(renderer, frame, at, {
        ...entity.get(spriteStyle2D),
        flipX: picture.flipX,
        alpha: picture.alpha,
        ...(picture.frame >= 0 ? { frame: picture.frame } : {}),
      })
  }
  const words = entity.get(label2D)
  if (words !== undefined) {
    drawText2D(renderer, words.text, entity, { size: words.size, color: words.color, align: words.align })
  }
  for (let index = first; index < live.used; index++) live.pool[index]!.entity = entity
}

export const drawSet2D = group<PrepareSystem>('draw entities 2D', [
  drawEntities2D,
  (_view, renderer) => {
    for (const { file, time, impact } of feelParticles(renderer)) {
      const origin = impact.position2D
      if (!origin) continue
      for (const { position2D: offset2D, size, colour } of particlesAt2D(file, time))
        drawSprite2D(renderer, file.material, origin.x + offset2D.x, origin.y + offset2D.y, { scale: size, colour })
    }
  },
])
