import { type State, type Trait, entitiesOf, position, set, trait } from '@automataframework/core'
import { drawCircle, drawRect } from '../shapes/shapes.ts'
import { drawSprite } from '../sprites/sprites.ts'
import { drawText } from '../text/text.ts'

/**
 * A picture from `automata.json` on a thing, drawn at its `position` as `drawSprite` draws it: the top left corner.
 * `frame` -1 is the whole picture; 0, 1, 2 is a cell of a row of pictures.
 */
const spriteFields = { id: '', scale: 1, rotation: 0, flipX: false as boolean, alpha: 1, frame: -1 }
export const sprite: Trait<typeof spriteFields> = trait('sprite', spriteFields)
/**
 * A filled shape on a thing: `kind` 'rect' fills `width` by `height` from its `position` (the top left corner), and
 * 'circle' fills `radius` around it (the middle), as `drawRect` and `drawCircle` do.
 */
const shapeFields = { kind: 'rect' as 'rect' | 'circle', width: 0, height: 0, radius: 0, color: '#ffffff' }
export const shape: Trait<typeof shapeFields> = trait('shape', shapeFields)
/** Words on a thing, drawn at its `position` as `drawText` draws them. */
const labelFields = { text: '', size: 16, color: '#ffffff', align: 'left' as 'left' | 'center' | 'right' }
export const label: Trait<typeof labelFields> = trait('label', labelFields)

/**
 * Draws every thing that has a `position` and a `shape`, `sprite` or `label`, in the order the things were made, and
 * on each its shape, then its picture, then its words (Facade over the draw calls). A game that only shows things
 * needs no `draw` of its own; one that also draws by hand still can.
 */
export function drawEntities(state: State<unknown>): void {
  for (const entity of entitiesOf(state.world)) {
    const at = entity.get(position)
    if (at === undefined) continue
    const form = entity.get(shape)
    if (form !== undefined) {
      if (form.kind === 'circle') drawCircle(at.x, at.y, form.radius, form.color)
      else drawRect(at.x, at.y, form.width, form.height, form.color)
    }
    const picture = entity.get(sprite)
    if (picture !== undefined)
      drawSprite(picture.id, at.x, at.y, {
        scale: picture.scale,
        rotation: picture.rotation,
        flipX: picture.flipX,
        alpha: picture.alpha,
        ...(picture.frame >= 0 ? { frame: picture.frame } : {}),
      })
    const words = entity.get(label)
    if (words !== undefined) {
      drawText(words.text, at.x, at.y, { size: words.size, color: words.color, align: words.align })
    }
  }
}

/** The draw system as a ready set for a game's `draw` group: `systems: { draw: [drawSet] }`. */
export const drawSet = set<unknown>('draw things', [drawEntities])
