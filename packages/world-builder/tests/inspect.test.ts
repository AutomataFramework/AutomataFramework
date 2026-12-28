import { expect, test } from 'bun:test'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { commands, inspectCompare } from '../src/index.ts'
import { captureFrames } from '../src/inspection/flicker.ts'
import { metrics } from '../src/inspection/metrics.ts'

async function flicker(first: ReturnType<typeof row>, render: (offset: number) => Promise<ReturnType<typeof row>>) {
  const frames = await captureFrames(
    { station: 'front', look: 'mesh' },
    {
      render: async ({ layers, offset }) => (layers ? first : render(offset)),
    },
  )
  return frames.flicker
}

test('a renderer can reuse the same buffer without changing the reference or hiding movement', async () => {
  const image = row(0, 0)
  const result = await captureFrames(
    { station: 'front', look: 'mesh' },
    {
      async render({ layers, offset }) {
        image.pixels[0] = layers ? 0 : 255
        image.pixels[4] = offset ? 255 : 0
        return image
      },
    },
  )
  expect(result.flicker).toEqual({ still: 0.5, slide: 0 })
  expect(Buffer.from(result.pixels, 'base64')).toEqual(Buffer.from(row(0, 0).pixels))
})

function row(...values: number[]) {
  return {
    width: values.length,
    height: 1,
    pixels: Uint8Array.from(values.flatMap((value) => [value, value, value, 255])),
  }
}

test('native shares use pixel counts, including repeated palette colours and only the silhouette edge', () => {
  const image = row(0, 255, 128, 255, 0)
  image.pixels.set([46, 34, 47], 16)
  const measured = metrics(image, {
    owners: ['sky', 'hero'],
    figure: 'hero',
    ownerIds: Uint8Array.of(0, 1, 1, 1, 0),
    background: row(0, 0, 128, 0, 0).pixels,
    depth: Uint8Array.of(0, 84, 85, 169, 170),
    lights: 2,
    triangles: 123,
    drawCalls: 3,
  })
  const histogram = Array<number>(256).fill(0)
  histogram[0] = histogram[37] = histogram[128] = 1
  histogram[255] = 2
  expect(measured).toEqual({
    histogram,
    bands: { dark: 0.4, mid: 0.2, light: 0.4 },
    distinctColours: 4,
    paletteColours: 2,
    paletteShare: 0.6,
    ownerShares: { sky: 0.4, hero: 0.6 },
    silhouetteContrast: 1,
    blackShare: 0.2,
    whiteShare: 0.4,
    depth: { near: 0.4, middle: 0.4, far: 0.2 },
    lights: 2,
    triangles: 123,
    drawCalls: 3,
  })
})

test('30 still frames and 30 shifted steps ignore the newly exposed column on every row', async () => {
  const offsets: number[] = []
  const pattern = (offset: number) => ({ ...row(offset, offset - 1, offset - 2, 99, 99, 99), width: 3, height: 2 })
  expect(
    await flicker(pattern(0), async (offset) => {
      offsets.push(offset)
      return pattern(offset)
    }),
  ).toEqual({ still: 0, slide: 0 })
  expect(offsets).toEqual([...Array(29).fill(0), ...Array.from({ length: 30 }, (_, index) => index + 1)])
  expect(await flicker(row(1, 1), async () => row(1, 1))).toEqual({ still: 0, slide: 0 })
})

test('flicker counts a recurring flash once and measures crawl over the overlap', async () => {
  let tick = 0
  expect(await flicker(row(0, 0, 0), async (offset) => (offset ? row(0, 0, 1) : row(++tick % 2, 0, 0)))).toEqual({
    still: 1 / 3,
    slide: 31 / 60,
  })
  expect(await flicker(row(0, 1, 0), async () => row(0, 1, 0))).toEqual({ still: 0, slide: 1 })
})

test('inspect compare names changed numbers, pictures and missing stations', () => {
  const root = mkdtempSync(join(tmpdir(), 'compare-'))
  try {
    const save = (name: string, frames: object) => {
      const folder = join(root, name)
      mkdirSync(folder)
      writeFileSync(join(folder, 'inspect.json'), JSON.stringify({ frames }))
      return folder
    }
    const first = save('first', { front: { picture: 'a', flicker: { slide: 0 } }, side: {} })
    const second = save('second', { front: { picture: 'b', flicker: { slide: 0.1 } }, back: {} })
    expect(inspectCompare(first, first)).toEqual([])
    expect(inspectCompare(first, second)).toEqual([
      'frames.front.picture changed',
      'frames.front.flicker.slide changed from 0 to 0.1',
      'frames.side removed',
      'frames.back added',
    ])
    expect(() => inspectCompare(root, first)).toThrow('inspect.json')
  } finally {
    rmSync(root, { recursive: true, force: true })
  }
})

test('RST-90 inspect without an injected browser gives one installation sentence', async () => {
  const command = commands[0]!
  const result = await command.run({} as never, { cwd: '.', say: () => {} })
  expect(result).toEqual({
    ok: false,
    problems: [
      {
        file: '',
        line: 0,
        message: 'Run npx playwright-core install chromium in the game folder to install a browser.',
        fix: '',
      },
    ],
  })
})

test('a bad station cannot write outside the inspection folder and still closes the page', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'station-'))
  let closed = false
  let query = new URLSearchParams()
  try {
    mkdirSync(join(cwd, 'dist'))
    writeFileSync(join(cwd, 'dist/index.html'), '')
    const page = {
      async goto(url: string) {
        query = new URL(url).searchParams
      },
      async evaluate<Value>() {
        return [{ station: '../outside', look: 'day' }] as Value
      },
      async close() {
        closed = true
      },
    }
    const result = await commands[0]!.run({ route: '/', output: 'shots' } as never, {
      cwd,
      say: () => {},
      browser: async () => page,
    })
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.problems[0]?.message).toContain('station')
    expect(closed).toBe(true)
    expect(query.has('cold')).toBe(true)
    expect(query.has('inspect')).toBe(true)
    expect(query.has('look')).toBe(false)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('a failed release preserves the original capture error', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'capture-'))
  try {
    mkdirSync(join(cwd, 'dist'))
    writeFileSync(join(cwd, 'dist/index.html'), '')
    let calls = 0
    const page = {
      async goto() {},
      async evaluate<Value>() {
        if (++calls === 1) return [{ station: 'hall', look: 'vintage' }] as Value
        throw Error(calls === 2 ? 'capture failed' : 'release failed')
      },
      async close() {},
    }
    const result = await commands[0]!.run({ route: '/', output: 'shots' } as never, {
      cwd,
      say: () => {},
      browser: async () => page,
    })
    expect(calls).toBe(3)
    expect(result).toMatchObject({ ok: false, problems: [{ message: 'capture failed' }] })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
