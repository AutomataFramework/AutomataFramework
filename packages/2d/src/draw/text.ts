import type { Renderer } from '@automataframework/core'
import { type Drawn2D, placeOf } from '../renderer/position.ts'
import { nextSprite, started, type Word, frameNumber, resolution } from '../renderer/renderer.ts'
import { upload } from '../renderer/pictures.ts'
const cacheLimit = 128
const pad = 1

const font = (size: number): string => `${size}px system-ui, sans-serif`

/** Words are written at the canvas's own resolution, so they are as sharp as anything else on it. */
function makePicture(renderer: Renderer, text: string, size: number, color: string, scale: number): Word {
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
  const texture = upload(started(renderer).cards.owner, 'word', canvas, scale > 1 ? 'linear' : 'nearest', scale)
  return { texture, ink, frame: -1 }
}

/** Makes room for one more: throws away the pictures not used for the longest time, never one this frame still needs. */
function trim(pictures: Map<string, Word>, frame: number): void {
  for (const [key, picture] of pictures) {
    if (pictures.size < cacheLimit || picture.frame === frame) return
    pictures.delete(key)
    picture.texture.atlas.destroy()
  }
}
/** Count cached text images.
 * @public Used by browser tests through the page. */
export const textCacheSize = (renderer: Renderer): number => started(renderer).words.size

type Options = { size?: number; color?: string; align?: 'left' | 'center' | 'right' }
/** Draw a line of text with its top at the given height.
 * @param renderer - Current frame renderer.
 * @param text - Words to display.
 * @param thing - Point or entity at the text anchor.
 * @param options - Size, colour and horizontal alignment.
 * @param x - Left, centre or right anchor according to alignment.
 * @param y - Top of the text.
 * @example `drawText2D(renderer, 'Go', player)` */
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
  const { words: pictures } = started(renderer)
  let picture = pictures.get(key)
  if (!picture) {
    trim(pictures, frame)
    picture = makePicture(renderer, text, size, color, scale)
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
  nextSprite(
    renderer,
    texture,
    left + (texture.width * at.scale) / 2,
    snap(y - pad * at.scale) + (texture.height * at.scale) / 2,
    at.scale,
    at.scale,
    at.rotation,
  )
  started(renderer).counter.count('text')
}
