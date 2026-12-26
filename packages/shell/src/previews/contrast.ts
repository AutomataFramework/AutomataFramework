import { clamp } from '@automataframework/core'
import { backgrounds } from '../theme/skin.ts'
import type { NineSlice } from '../formats/screen-schemas.ts'

type Pixel = Uint8ClampedArray
function luminance(bytes: Pixel) {
  return [0.2126, 0.7152, 0.0722].reduce((sum, weight, index) => {
    const value = bytes[index]! / 255
    return sum + weight * (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4)
  }, 0)
}

// CSS centres the first repeated tile. Round fits a whole number of tiles across the middle.
function coordinate(size: number, pixels: number, start: number, end: number, scale: number, fill: NineSlice['fill']) {
  const span = size - (start + end) * scale
  const middle = pixels - start - end
  const tile = middle * scale
  const length = fill === 'repeat' ? tile : fill === 'round' ? span / Math.max(1, Math.round(span / tile)) : span
  const offset = fill === 'repeat' ? (length - span) / 2 : 0
  return (position: number) => {
    position = clamp(position, 0, size)
    if (position < start * scale) return Math.floor(position / scale)
    if (position >= size - end * scale) return Math.min(pixels - 1, pixels - Math.ceil((size - position) / scale))
    const along = (position - start * scale + offset) / length
    return start + Math.floor((along - Math.floor(along)) * middle)
  }
}

export function skinSampler(box: DOMRect, slice: NineSlice, width: number, height: number, pixels: Pixel) {
  const { top, right, bottom, left } = slice.edges
  if (box.width <= 0 || box.height <= 0 || width <= left + right || height <= top + bottom) return
  const fit = Math.floor(Math.min(Math.round(box.width) / width, Math.round(box.height) / height))
  const requested = slice.scale ?? Math.max(1, fit)
  const scale = Math.min(requested, box.width / (left + right), box.height / (top + bottom))
  const x = coordinate(box.width, width, left, right, scale, slice.fill)
  const y = coordinate(box.height, height, top, bottom, scale, slice.fill)
  return (across: number, down: number) => {
    const index = 4 * (y(down - box.top) * width + x(across - box.left))
    return pixels.subarray(index, index + 4)
  }
}

export async function skinPixels(root: HTMLElement) {
  const layers = new Map<Element, (x: number, y: number) => Pixel>()
  await Promise.all(
    [...root.querySelectorAll('[data-skin]')].map(async (frame) => {
      const slice = backgrounds.get(frame)
      if (!slice) return
      // CSS has already resolved state precedence and any pictures still loading.
      const source = getComputedStyle(frame).borderImageSource
      if (!source.startsWith('url(')) return
      const image = new Image()
      image.src = source.slice(5, -2)
      try {
        await image.decode()
      } catch {
        return
      }
      const canvas = document.createElement('canvas')
      const width = (canvas.width = image.naturalWidth)
      const height = (canvas.height = image.naturalHeight)
      const context = canvas.getContext('2d')!
      context.drawImage(image, 0, 0)
      const sample = skinSampler(
        frame.getBoundingClientRect(),
        slice,
        width,
        height,
        context.getImageData(0, 0, width, height).data,
      )
      if (sample) layers.set(frame.parentElement!, sample)
    }),
  )
  return layers
}

export function contrast(
  context: CanvasRenderingContext2D,
  node: HTMLElement,
  text: DOMRect[],
  skins: Awaited<ReturnType<typeof skinPixels>>,
) {
  const layers: (string | ((x: number, y: number) => Pixel))[] = []
  for (let part: HTMLElement | null = node; part; part = part.parentElement) {
    const skin = skins.get(part)
    if (skin) layers.push(skin)
    const shape = part.querySelector(':scope > .shape > .body')
    if (shape) layers.push(getComputedStyle(shape).fill)
    layers.push(getComputedStyle(part).backgroundColor)
  }
  layers.reverse()
  const ink = getComputedStyle(node).color
  const paint = (colour: string) => {
    context.fillStyle = 'rgba(0,0,0,0)'
    context.fillStyle = colour
    context.fillRect(0, 0, 1, 1)
  }
  const brightness = () => luminance(context.getImageData(0, 0, 1, 1).data)
  const seen = new Set<string>()
  let lowest = Infinity
  function sample(x: number, y: number) {
    const colours = layers.map((layer) => {
      if (typeof layer === 'string') return layer
      const [red, green, blue, alpha] = layer(x, y)
      return 'rgba(' + red + ',' + green + ',' + blue + ',' + alpha! / 255 + ')'
    })
    const key = colours.join(' ')
    if (seen.has(key)) return
    seen.add(key)
    paint('white')
    colours.forEach(paint)
    const background = brightness()
    paint(ink)
    const foreground = brightness()
    const ratio = (Math.max(foreground, background) + 0.05) / (Math.min(foreground, background) + 0.05)
    lowest = Math.min(lowest, ratio)
  }
  if (layers.every((layer) => typeof layer === 'string')) sample(0, 0)
  else
    for (const rect of text)
      for (let y = rect.top + 0.5; y < rect.bottom; y++) for (let x = rect.left + 0.5; x < rect.right; x++) sample(x, y)
  return lowest
}
