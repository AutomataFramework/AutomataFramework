import type { Renderer } from '@automataframework/core'
import { type Drawn2D, placeOf } from '../renderer/position.ts'
import { nextSprite, started, type Picture, type Pixi, frameNumber, resolution } from '../renderer/renderer.ts'
const cacheLimit = 128
const pad = 1

const font = (size: number): string => `${size}px system-ui, sans-serif`

/** Words are written at the canvas's own resolution, so they are as sharp as anything else on it. */
function makePicture(
  renderer: Renderer,
  { Texture, CanvasSource }: Pixi,
  text: string,
  size: number,
  color: string,
  scale: number,
): Picture {
  const paper = (started(renderer).paper ??= Object.assign(document.createElement('canvas'), {
    width: 1,
    height: 1,
  }).getContext('2d', {
    willReadFrequently: true,
  }) as CanvasRenderingContext2D)
  paper.font = font(size)
  const ink = paper.measureText(text).width
  const canvas = Object.assign(document.createElement('canvas'), {
    width: Math.ceil((Math.ceil(ink) + pad * 2) * scale),
    height: Math.ceil((Math.ceil(size * 1.3) + pad * 2) * scale),
  })
  const g = canvas.getContext('2d') as CanvasRenderingContext2D
  g.scale(scale, scale)
  g.font = font(size)
  g.textBaseline = 'top'
  g.fillStyle = color
  g.fillText(text, pad, pad)
  const texture = new Texture({ source: new CanvasSource({ resource: canvas, resolution: scale }) })
  texture.source.scaleMode = scale > 1 ? 'linear' : 'nearest'
  return { texture, width: texture.width, ink, frame: -1 }
}

/** Makes room for one more: throws away the pictures not used for the longest time, never one this frame still needs. */
function trim(pictures: Map<string, Picture>, frame: number): void {
  for (const [key, picture] of pictures) {
    if (pictures.size < cacheLimit || picture.frame === frame) return
    pictures.delete(key)
    picture.texture.destroy(true)
  }
}

/**
 * How many pictures of words are kept.
 * @public Read by the browser tests, which reach it through the page.
 */
export const textCacheSize = (renderer: Renderer): number => started(renderer).words.size

type Options = { size?: number; color?: string; align?: 'left' | 'center' | 'right' }

/** Draws words. x is the left end, the middle or the right end of them, as `align` says; y is their top. */
export function drawText2D(renderer: Renderer, text: string, thing: Drawn2D, options?: Options): void
export function drawText2D(renderer: Renderer, text: string, x: number, y: number, options?: Options): void
export function drawText2D(
  renderer: Renderer,
  text: string,
  ...args: [Drawn2D, (Options | undefined)?] | [number, number, (Options | undefined)?]
): void {
  if (text === '') return
  const at =
    typeof args[1] === 'number'
      ? { x: args[0] as number, y: args[1], rotation: 0, scale: 1 }
      : placeOf(renderer, args[0] as Drawn2D)
  const { x, y } = at
  const options = (typeof args[1] === 'number' ? args[2] : args[1]) ?? {}
  const size = options.size ?? 16
  const color = options.color ?? '#ffffff'
  const scale = resolution(renderer)
  const key = `${scale}|${size}|${color}|${text}`
  const frame = frameNumber(renderer)
  const { words: pictures, pixi } = started(renderer)
  let picture = pictures.get(key)
  if (!picture) {
    trim(pictures, frame)
    picture = makePicture(renderer, pixi, text, size, color, scale)
    pictures.set(key, picture)
  } else if (picture.frame !== frame) {
    pictures.delete(key)
    pictures.set(key, picture)
  }
  picture.frame = frame
  const share = options.align === 'center' ? 0.5 : options.align === 'right' ? 1 : 0
  const { texture } = picture
  // Placed on a whole real pixel, so the edges of the letters are not smeared across two.
  const snap = (v: number): number => Math.round(v * scale) / scale
  const left = snap(x - (picture.ink * share + pad) * at.scale)
  const sprite = nextSprite(renderer)
  sprite.texture = texture
  sprite.position.set(left + (texture.width * at.scale) / 2, snap(y - pad * at.scale) + (texture.height * at.scale) / 2)
  sprite.scale.set(at.scale, at.scale)
  sprite.rotation = at.rotation ?? 0
  sprite.tint = 0xffffff
  sprite.alpha = 1
  started(renderer).counter.count('text')
}
