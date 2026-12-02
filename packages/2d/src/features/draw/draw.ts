import { type State, type Trait, entitiesOf, position2D, set, trait } from '@automataframework/core'
import { drawCircle2D, drawRect2D } from '../shapes/shapes.ts'
import { drawSprite2D } from '../sprites/sprites.ts'
import { drawText2D } from '../text/text.ts'

/**
 * A picture from `automata.json` on a thing, drawn at its `position2D` as `drawSprite2D` draws it: the top left corner.
 * `frame` -1 is the whole picture; 0, 1, 2 is a cell of a row of pictures.
 */
const spriteFields = { id: '', scale: 1, rotation: 0, flipX: false as boolean, alpha: 1, frame: -1 }
export const sprite2D: Trait<typeof spriteFields> = trait('sprite2D', spriteFields)
/**
 * A filled shape on a thing: `kind` 'rect' fills `width` by `height` from its `position2D` (the top left corner), and
 * 'circle' fills `radius` around it (the middle), as `drawRect2D` and `drawCircle2D` do.
 */
const shapeFields = { kind: 'rect' as 'rect' | 'circle', width: 0, height: 0, radius: 0, color: '#ffffff' }
export const shape2D: Trait<typeof shapeFields> = trait('shape2D', shapeFields)
/** Words on a thing, drawn at its `position2D` as `drawText2D` draws them. */
const labelFields = { text: '', size: 16, color: '#ffffff', align: 'left' as 'left' | 'center' | 'right' }
export const label2D: Trait<typeof labelFields> = trait('label2D', labelFields)

/**
 * Draws every thing that has a `position2D` and a `shape2D`, `sprite2D` or `label2D`, in the order the things were
 * made, and on each its shape, then its picture, then its words (Facade over the draw calls). A game that only shows
 * things needs no `draw` of its own; one that also draws by hand still can.
 */
export function drawEntities2D(state: State<unknown>): void {
  for (const entity of entitiesOf(state.world)) {
    const at = entity.get(position2D)
    if (at === undefined) continue
    const form = entity.get(shape2D)
    if (form !== undefined) {
      if (form.kind === 'circle') drawCircle2D(at.x, at.y, form.radius, form.color)
      else drawRect2D(at.x, at.y, form.width, form.height, form.color)
    }
    const picture = entity.get(sprite2D)
    if (picture !== undefined)
      drawSprite2D(picture.id, at.x, at.y, {
        scale: picture.scale,
        rotation: picture.rotation,
        flipX: picture.flipX,
        alpha: picture.alpha,
        ...(picture.frame >= 0 ? { frame: picture.frame } : {}),
      })
    const words = entity.get(label2D)
    if (words !== undefined) {
      drawText2D(words.text, at.x, at.y, { size: words.size, color: words.color, align: words.align })
    }
  }
}

/** The draw system as a ready set for a game's `draw` group: `systems: { draw: [drawSet2D] }`. */
export const drawSet2D = set<unknown>('draw things 2D', [drawEntities2D])
