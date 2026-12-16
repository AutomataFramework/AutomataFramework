import { expect, test } from 'bun:test'
import { coverPart, pictureSize, takePicture } from '../../../src/features/save-picture/picture.ts'

type Part = { left: number; top: number; width: number; height: number }

/** A stand-in 2D canvas: it records where the picture was copied from, and reads back the alpha it is given. */
function standIn(alpha: number, calls: number[][] = []) {
  return () => ({
    width: 0,
    height: 0,
    getContext: () => ({
      drawImage: (_source: never, ...where: number[]) => void calls.push(where),
      getImageData: (_x: number, _y: number, w: number, h: number) => ({
        data: Array.from({ length: w * h * 4 }, (_, at) => (at % 4 === 3 ? alpha : 10)),
      }),
    }),
    toDataURL: (type: string) => `data:${type};base64,AAAA`,
  })
}

test('a picture is drawn first, then copied to 160 by 90 as a JPEG', () => {
  const order: string[] = []
  const calls: number[][] = []
  const picture = takePicture({ width: 640, height: 360 }, () => order.push('draw'), standIn(255, calls))
  expect(picture).toBe('data:image/jpeg;base64,AAAA')
  expect(order).toEqual(['draw'])
  expect(calls).toEqual([[0, 0, 640, 360, 0, 0, pictureSize.width, pictureSize.height]])
})

test('a 4 by 3 picture is fitted to cover and centred: its middle band is kept', () => {
  expect(coverPart(400, 300)).toEqual({ x: 0, y: 37.5, width: 400, height: 225 })
  expect(coverPart(90, 90)).toEqual({ x: 0, y: 19.6875, width: 90, height: 50.625 })
})

test('a canvas that reads back fully clear gives no picture', () => {
  expect(takePicture({ width: 640, height: 360 }, () => {}, standIn(0))).toBeUndefined()
})

const throwing = () => {
  throw new Error('The canvas is tainted.')
}

test('a canvas that throws when read gives no picture, and nothing throws out of it', () => {
  expect(takePicture({ width: 640, height: 360 }, () => {}, throwing)).toBeUndefined()
  expect(takePicture({ width: 640, height: 360 }, throwing, standIn(255))).toBeUndefined()
})

/** A drawn fake: the game's picture as a colour for each of its own pixels, the part always seen 640 by 360. */
const colourAt = (x: number, y: number): number => (Math.floor(x / 40) * 7 + Math.floor(y / 30) * 13) % 256

/** Copies the picture as a canvas showing the game's pixels from `viewLeft` at `scale` would, 160 by 90. */
const shot = (canvas: { width: number; height: number }, viewLeft: number, scale: number, part?: Part) => {
  const calls: number[][] = []
  takePicture(canvas, () => {}, standIn(255, calls), part)
  const [sx = 0, sy = 0, sw = 0, sh = 0] = calls[0] ?? []
  return Array.from({ length: 90 * 160 }, (_, at) => {
    const [px, py] = [(at % 160) + 0.5, Math.floor(at / 160) + 0.5]
    return colourAt((sx + (px * sw) / 160) / scale + viewLeft, (sy + (py * sh) / 90) / scale)
  })
}

test('10c: only the part always seen is copied, so a wide screen and a 16 by 9 one give the same picture', () => {
  const even = shot({ width: 640, height: 360 }, 0, 1)
  // A 2400 by 1080 phone: the canvas at scale 3 shows 160 more game pixels each side.
  const wide = shot({ width: 2400, height: 1080 }, -160, 3, { left: 480, top: 0, width: 1920, height: 1080 })
  const differ = even.filter((colour, at) => colour !== wide[at]).length / even.length
  expect(differ).toBeLessThan(0.02)
  // Without the part, the whole wide canvas would be copied, and the pictures would differ.
  const whole = shot({ width: 2400, height: 1080 }, -160, 3)
  expect(even.filter((colour, at) => colour !== whole[at]).length / even.length).toBeGreaterThan(0.2)
})
