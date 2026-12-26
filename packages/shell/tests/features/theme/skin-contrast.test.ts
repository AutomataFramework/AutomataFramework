import { expect, test } from 'bun:test'
import { skinSampler, skinPixels, contrast } from '../../../src/previews/contrast.ts'
import { backgrounds } from '../../../src/theme/skin.ts'

const box = (width: number, height: number) => ({ left: 10, top: 20, width, height }) as DOMRect
const slice = { picture: 'face', edges: { top: 1, right: 1, bottom: 1, left: 1 } }
const pixels = Uint8ClampedArray.from({ length: 16 * 4 }, (_, index) => Math.floor(index / 4))

test('skin sampling clamps overhanging text and shrinks all four borders together', () => {
  const sample = skinSampler(box(4, 8), { ...slice, scale: 4 }, 4, 4, pixels)!
  expect(sample(-10, 0)[0]).toBe(0)
  expect(sample(14, 28)[0]).toBe(15)
  expect(sample(40, 60)[0]).toBe(15)
  expect(sample(12.5, 22.5)[0]).toBe(7)
  expect(sample(11.5, 25.5)[0]).toBe(8)
  const fit = skinSampler(box(8, 9), slice, 4, 4, pixels)!
  expect(fit(11.5, 21.5)[0]).toBe(0)
  expect(fit(12.5, 22.5)[0]).toBe(5)
})

test('skin sampling skips collapsed boxes and images without a centre', () => {
  for (const [width, height] of [
    [0, 4],
    [4, 0],
    [2, 4],
    [4, 1],
  ] as const)
    expect(skinSampler(box(8, 8), slice, width, height, pixels)).toBeUndefined()
  expect(skinSampler(box(0, 8), slice, 4, 4, pixels)).toBeUndefined()
  expect(skinSampler(box(8, 0), slice, 4, 4, pixels)).toBeUndefined()
})

test('the active face is decoded before measuring the box and a broken face is ignored', async () => {
  const parentElement = {}
  const frame = { parentElement, getBoundingClientRect: () => box(8, 8) } as unknown as HTMLElement
  const root = { querySelectorAll: () => [frame] } as unknown as HTMLElement
  backgrounds.set(frame, slice)
  let state = 'focus'
  let drawn = ''
  class Picture {
    src = ''
    naturalWidth = 0
    naturalHeight = 0
    async decode() {
      if (this.src === 'broken.png') throw Error('Broken image')
      this.naturalHeight = this.naturalWidth = 4
    }
  }
  const context = {
    drawImage(image: Picture) {
      drawn = image.src
    },
    getImageData: () => ({ data: pixels }),
  }
  const globals = {
    Image: globalThis.Image,
    document: globalThis.document,
    getComputedStyle: globalThis.getComputedStyle,
  }
  Object.assign(globalThis, {
    Image: Picture,
    document: { createElement: () => ({ getContext: () => context }) },
    getComputedStyle: () => ({ borderImageSource: 'url("' + state + '.png")' }),
  })
  try {
    expect((await skinPixels(root)).get(frame.parentElement!)!(11.5, 21.5)[0]).toBe(0)
    expect(drawn).toBe('focus.png')
    state = 'disabled'
    await skinPixels(root)
    expect(drawn).toBe('disabled.png')
    state = 'broken'
    expect((await skinPixels(root)).size).toBe(0)
  } finally {
    Object.assign(globalThis, globals)
  }
})

test('an SVG fill that Canvas cannot parse does not repaint the preceding layer', () => {
  let style = ''
  const fills: string[] = []
  const context = {
    set fillStyle(value: string) {
      if (value !== 'none') style = value
    },
    fillRect() {
      fills.push(style)
    },
    getImageData: () => ({ data: pixels }),
  } as unknown as CanvasRenderingContext2D
  const node = { querySelector: () => ({}) } as unknown as HTMLElement
  const before = globalThis.getComputedStyle
  Object.assign(globalThis, {
    getComputedStyle: () => ({ color: 'black', backgroundColor: 'rgba(0,0,0,0.5)', fill: 'none' }),
  })
  try {
    contrast(context, node, [], new Map())
    expect(fills).toEqual(['white', 'rgba(0,0,0,0.5)', 'rgba(0,0,0,0)', 'black'])
  } finally {
    globalThis.getComputedStyle = before
  }
})
