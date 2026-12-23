import type { Renderer } from '@automataframework/core'
import { type Drawn2D, placeOf } from '../renderer/position.ts'
import { nextSprite, started } from '../renderer/renderer.ts'
import type { Texture } from 'pixi.js'

/**
 * Makes `source` (a canvas, an image or a bitmap) the picture called `id`. Pictures stay sharp when made bigger.
 * @public Used by the browser tests, which reach it through the page.
 */
export function addTexture(renderer: Renderer, id: string, source: CanvasImageSource): void {
  const texture = started(renderer).pixi.Texture.from(source, true)
  texture.source.scaleMode = 'nearest'
  const { textures, cells } = started(renderer)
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
function stand(renderer: Renderer, id: string): Texture {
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
    live.placeholder = live.pixi.Texture.from(square, true)
    live.placeholder.source.scaleMode = 'nearest'
  }
  return live.placeholder
}

/** Cell `n` of a row of square pictures, as wide as the row is high. Counting goes round. */
function cell(renderer: Renderer, id: string, whole: Texture, n: number): Texture {
  const size = whole.height
  const count = Math.max(1, Math.floor(whole.width / size))
  const {
    cells,
    pixi: { Texture, Rectangle },
  } = started(renderer)
  const list = cells.get(id) ?? []
  cells.set(id, list)
  const index = ((Math.trunc(n) % count) + count) % count
  list[index] ??= new Texture({ source: whole.source, frame: new Rectangle(index * size, 0, size, size) })
  return list[index]
}

type Options = { scale?: number; rotation?: number; flipX?: boolean; alpha?: number; frame?: number }

/** Draws the picture `id` with its top left corner at x, y. It turns and flips on its middle. */
export function drawSprite2D(renderer: Renderer, id: string, thing: Drawn2D, options?: Options): void
export function drawSprite2D(renderer: Renderer, id: string, x: number, y: number, options?: Options): void
export function drawSprite2D(
  renderer: Renderer,
  id: string,
  ...args: [Drawn2D, (Options | undefined)?] | [number, number, (Options | undefined)?]
): void {
  const options = (typeof args[1] === 'number' ? args[2] : args[1]) ?? {}
  const at =
    typeof args[1] === 'number'
      ? { x: args[0] as number, y: args[1], rotation: options.rotation ?? 0, scale: options.scale ?? 1 }
      : placeOf(renderer, args[0] as Drawn2D, options)
  drawSpriteAt(renderer, id, at, options)
}

export function drawSpriteAt(
  renderer: Renderer,
  id: string,
  { x, y, rotation, scale }: ReturnType<typeof placeOf>,
  options: Options,
) {
  const whole = started(renderer).textures.get(id) ?? stand(renderer, id)
  const texture = options.frame === undefined ? whole : cell(renderer, id, whole, options.frame)
  const sprite = nextSprite(renderer)
  sprite.texture = texture
  sprite.position.set(x + (texture.width * scale) / 2, y + (texture.height * scale) / 2)
  sprite.scale.set(options.flipX ? -scale : scale, scale)
  sprite.rotation = rotation
  sprite.alpha = options.alpha ?? 1
  sprite.tint = 0xffffff
  started(renderer).counter.count('sprite')
}
