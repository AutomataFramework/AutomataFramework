import { paintOf } from '../renderer/color.ts'
import type { Renderer, QuadOptions } from '@automataframework/core'
import { type Drawn2D, placeOf } from '../renderer/position.ts'
import { nextSprite, started, spriteShader } from '../renderer/renderer.ts'
import { filtered, upload, type Picture } from '../renderer/pictures.ts'
/** Register a canvas, image or bitmap as `id`, keeping enlarged pixels sharp.
 * @public Used by browser tests through the page. */
export function addTexture(renderer: Renderer, id: string, source: CanvasImageSource): void {
  const { textures, cells, cards } = started(renderer)
  const texture = upload(cards.owner, id, source, 'nearest')
  textures.get(id)?.alternate?.destroy()
  textures.get(id)?.atlas.destroy()
  textures.set(id, texture)
  cells.delete(id)
}
/** Reads each picture a game lists in `automata.json` and keeps it under its id. */
export async function loadTextures(
  renderer: Renderer,
  assets: { id: string; path: string }[],
  read: (path: string) => Promise<Blob>,
): Promise<void> {
  await Promise.all(
    assets.map(async ({ id, path }) => addTexture(renderer, id, await createImageBitmap(await read(path)))),
  )
}
/** A magenta square stands in for a picture that is not there, so the mistake can be seen and the game goes on. */
function stand(renderer: Renderer, id: string): Picture {
  const live = started(renderer)
  const { missing } = live
  if (!missing.has(id)) {
    missing.add(id)
    console.warn(`There is no picture called "${id}". Add it to "assets" in automata.json.`)
  }
  if (!live.placeholder) {
    const square = Object.assign(document.createElement('canvas'), { width: 8, height: 8 })
    const g = square.getContext('2d') as CanvasRenderingContext2D
    g.fillStyle = '#ff00ff'
    g.fillRect(0, 0, 8, 8)
    live.placeholder = upload(live.cards.owner, 'missing', square, 'nearest')
  }
  return live.placeholder
}
/** Cell `n` of a row of square pictures, as wide as the row is high. Counting goes round. */
function cell(renderer: Renderer, id: string, whole: Picture, n: number): Picture {
  const size = whole.height
  const count = Math.max(1, Math.floor(whole.width / size))
  const { cells } = started(renderer)
  const list = cells.get(id) ?? []
  cells.set(id, list)
  const index = ((Math.trunc(n) % count) + count) % count
  list[index] ??= { ...whole, width: size, left: (index * size) / whole.width, share: size / whole.width }
  return list[index]
}

/** Adds scale and rotation to the appearance of a sprite. */
export type SpriteOptions2D = QuadOptions & { scale?: number; rotation?: number }
/** Draw a picture at its pivot, or at its top left with rotation about its centre when no pivot is set.
 * @param renderer - Current frame renderer.
 * @param id - Picture in the manifest.
 * @param thing - Point or entity to draw at.
 * @param options - Pivot, order and shading overrides.
 * @param x - Horizontal anchor for the numeric form.
 * @param y - Vertical anchor for the numeric form.
 * @example `drawSprite2D(renderer, 'coin', coin)` */
export function drawSprite2D(renderer: Renderer, id: string, thing: Drawn2D, options?: SpriteOptions2D): void
export function drawSprite2D(renderer: Renderer, id: string, x: number, y: number, options?: SpriteOptions2D): void
export function drawSprite2D(
  renderer: Renderer,
  id: string,
  ...args: [Drawn2D, (SpriteOptions2D | undefined)?] | [number, number, (SpriteOptions2D | undefined)?]
): void {
  const options = (typeof args[1] === 'number' ? args[2] : args[1]) ?? {}
  const at =
    typeof args[1] === 'number'
      ? {
          x: args[0] as number,
          y: args[1],
          rotation: options.rotation ?? 0,
          scale: options.scale ?? 1,
          feel: undefined,
        }
      : placeOf(renderer, args[0] as Drawn2D, options)
  drawSpriteAt(
    renderer,
    id,
    at,
    options,
    typeof args[1] !== 'number' && typeof args[0] === 'number'
      ? (args[0] as import('@automataframework/core').Entity)
      : undefined,
  )
}

export function drawSpriteAt(
  renderer: Renderer,
  id: string,
  { x, y, rotation, scale, feel }: ReturnType<typeof placeOf>,
  options: SpriteOptions2D,
  entity?: import('@automataframework/core').Entity,
) {
  const live = started(renderer)
  const whole = live.textures.get(id) ?? stand(renderer, id)
  const region = options.frame === undefined ? whole : cell(renderer, id, whole, options.frame)
  const picture = filtered(live.cards.owner, whole, region, options.filter)
  const density = options.pixelsPerUnit ?? 1
  if (!(density > 0)) throw Error('Give pixelsPerUnit a positive value.')
  const size = scale / density
  const scaleX = (options.flipX ? -size : size) * (1 + (feel?.squash ?? 0))
  const scaleY = (options.flipY ? -size : size) * (1 - (feel?.squash ?? 0))
  const { pivot } = options
  if (pivot) {
    const across = (0.5 - pivot[0]) * picture.width * scaleX
    const down = (0.5 - pivot[1]) * picture.height * scaleY
    x += across * Math.cos(rotation) - down * Math.sin(rotation)
    y += across * Math.sin(rotation) + down * Math.cos(rotation)
  } else {
    x += (picture.width * size) / 2
    y += (picture.height * size) / 2
  }
  const paint = options.colour === undefined ? undefined : paintOf(options.colour, live.palette)
  nextSprite(
    renderer,
    picture,
    x,
    y,
    scaleX,
    scaleY,
    rotation,
    paint?.tint,
    (options.alpha ?? 1) * (paint?.alpha ?? 1) * (1 - (feel?.flash ?? 0) * 0.5),
    options,
    options.shader ? spriteShader(live, options.shader, options.params) : undefined,
  )
  live.pool[live.used - 1]!.entity = entity
  live.counter.count('sprite')
}
