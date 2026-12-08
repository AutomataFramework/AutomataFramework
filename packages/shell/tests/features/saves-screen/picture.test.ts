import { expect, test } from 'bun:test'
import { coverPart, pictureSize, takePicture } from '../../../src/features/saves-screen/picture.ts'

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
