import { expect, test } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { blownUp } from '../clean/blown-up.ts'
import { resurrect64 } from '../../../src/index.ts'
import { checkPixelArt } from '../../../src/pixel-cleanup/index.ts'
import { decodePng, encodePng } from '../../../src/lib/png.ts'
import { main } from '../../../src/bin.ts'
import { clean, type Cleaned } from '../../../src/make/clean/clean.ts'
import { monthSpend, readLedger } from '../../../src/make/ledger.ts'
import { type Deps, makeArt, reviewArt } from '../../../src/make/make.ts'
import { MODELS } from '../../../src/make/models.ts'
import { sidecarPath, sidecarProblems } from '../../../src/make/sidecar.ts'

const NOW = new Date('2026-11-27T14:00:00Z')
const PNG = encodePng(2, 1, Uint8Array.from([1, 2, 250, 255, 9, 9, 9, 0]))

/** A stand-in fal.ai: answers each model call with a picture link, and the link with `PNG`. It records every call. */
function standIn(status = 200, bytes = PNG) {
  const calls: { url: string; body: Record<string, unknown> }[] = []
  const fake = (async (url: string, init?: RequestInit) => {
    calls.push({ url, body: init?.body ? JSON.parse(String(init.body)) : {} })
    if (url.startsWith('https://fal.run/')) {
      if (status !== 200) return new Response('no credit', { status })
      return Response.json({ images: [{ url: 'https://fal.media/made.png' }], seed: 41 })
    }
    return new Response(new Uint8Array(bytes))
  }) as typeof fetch
  return { fake, calls }
}

// The stand-in cleaner gives back a 2 by 1 picture: one odd colour and one clear pixel.
const cleaned: Cleaned = { width: 2, height: 1, rgba: Uint8Array.from([1, 2, 250, 255, 9, 9, 9, 0]), scale: 8 }

function setup(status = 200, cleaner: Deps['clean'] = async () => cleaned) {
  const dir = mkdtempSync(join(tmpdir(), 'art-'))
  const { fake, calls } = standIn(status)
  const deps: Deps = {
    fetch: fake,
    key: 'test-key',
    ledger: join(dir, 'ledger.json'),
    now: () => NOW,
    seed: () => 7,
    clean: cleaner,
  }
  writeFileSync(
    join(dir, 'hero.json'),
    JSON.stringify({ name: 'hero', prompt: 'a small knight, pixel art', folder: 'out' }),
  )
  return { dir, deps, calls, brief: join(dir, 'hero.json') }
}

test('a brief makes a PNG with a complete sidecar, and its call is in the ledger', async () => {
  const { dir, deps, calls, brief } = setup()
  const path = await makeArt(brief, deps)
  expect(path).toBe(join(dir, 'out', 'hero.png'))
  expect([...readFileSync(path).subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10])
  const sidecar = JSON.parse(readFileSync(sidecarPath(path), 'utf8'))
  expect(sidecarProblems(sidecar)).toEqual([])
  expect(sidecar).toMatchObject({ prompt: 'a small knight, pixel art', model: MODELS.sprite.id, seed: 41, cost: 0.008 })
  expect(sidecar).toMatchObject({ maxColours: 256, cell: 8 })
  expect(sidecar.madeAt).toBe(NOW.toISOString())
  expect(sidecar.steps).toHaveLength(3)
  expect(calls[0]?.url).toBe(`https://fal.run/${MODELS.sprite.id}`)
  expect(calls[0]?.body).toMatchObject({ prompt: 'a small knight, pixel art', seed: 7 })
  expect(readLedger(deps.ledger)).toEqual([
    { at: NOW.toISOString(), model: MODELS.sprite.id, name: 'hero', cost: 0.008, kept: true },
  ])
})

test('a call whose picture is thrown away still adds its line', async () => {
  const { deps, brief } = setup(200, async () => {
    throw new Error('the cleaner broke')
  })
  await expect(makeArt(brief, deps)).rejects.toThrow('the cleaner broke')
  expect(readLedger(deps.ledger)).toMatchObject([{ kept: false, cost: 0.008 }])
})

test('a call fal.ai refuses adds its line too, and says why', async () => {
  const { deps, brief } = setup(402)
  await expect(makeArt(brief, deps)).rejects.toThrow('fal.ai said no (402)')
  expect(readLedger(deps.ledger)).toMatchObject([{ kept: false }])
})

const line = (at: string, cost: number) => ({ at, model: 'm', name: 'n', cost, kept: true })

test('at $50 this month, no call is made; last month does not count', async () => {
  const { deps, calls, brief } = setup()
  writeFileSync(deps.ledger, JSON.stringify([line('2026-10-30T00:00:00Z', 49), line('2026-11-01T00:00:00Z', 49.995)]))
  expect(monthSpend(readLedger(deps.ledger), NOW)).toBe(49.995)
  await expect(makeArt(brief, deps)).rejects.toThrow('the most is $50')
  expect(calls).toEqual([])
  expect(readLedger(deps.ledger)).toHaveLength(2)
})

test('review sends the picture to the reimagine model and saves the answer beside it', async () => {
  const { dir, deps, calls } = setup()
  const picture = join(dir, 'hero.png')
  writeFileSync(picture, PNG)
  const path = await reviewArt(picture, deps)
  expect(path).toBe(join(dir, 'hero.reimagined.png'))
  expect([...readFileSync(path)]).toEqual([...PNG])
  expect(sidecarProblems(JSON.parse(readFileSync(sidecarPath(path), 'utf8')))).toEqual([])
  expect(calls[0]?.url).toBe(`https://fal.run/${MODELS.reimagine.id}`)
  expect(String((calls[0]?.body['image_urls'] as string[] | undefined)?.[0])).toStartWith('data:image/png;base64,')
  expect(readLedger(deps.ledger)).toMatchObject([{ model: MODELS.reimagine.id, name: 'hero (review)', kept: true }])
})

test('a brief without a good name or prompt is refused in plain words, before any call', async () => {
  const { dir, deps, calls } = setup()
  writeFileSync(join(dir, 'bad.json'), JSON.stringify({ name: 'Hero Run', prompt: 'x' }))
  await expect(makeArt(join(dir, 'bad.json'), deps)).rejects.toThrow('small letters')
  writeFileSync(join(dir, 'bad.json'), JSON.stringify({ name: 'hero' }))
  await expect(makeArt(join(dir, 'bad.json'), deps)).rejects.toThrow('needs a "prompt"')
  expect(calls).toEqual([])
  expect(existsSync(deps.ledger)).toBe(false)
})

test('the command explains itself, and asks for the key before spending', async () => {
  const lines: string[] = []
  expect(await main([], {}, (l) => lines.push(l))).toBe(1)
  expect(lines.join('\n')).toContain('make-art <brief.json> --ledger')
  expect(await main(['hero.json', '--ledger', 'l.json'], {}, (l) => lines.push(l))).toBe(1)
  expect(lines.at(-1)).toBe('There is no fal.ai key. Put it in FAL_KEY and try again.')
})

test('--help shows how to use it and is not a mistake; a review with no picture says how', async () => {
  const lines: string[] = []
  expect(await main(['--help'], {}, (l) => lines.push(l))).toBe(0)
  expect(lines.join('\n')).toContain('make-art review <picture.png> --ledger')
  expect(await main(['review', '--ledger', 'l.json'], {}, (l) => lines.push(l))).toBe(1)
  expect(lines.at(-1)).toContain('make-art <brief.json> --ledger')
})

test('the cleaner must remove 2,000 colours before either generation path may write', async () => {
  const rgba = new Uint8Array(50 * 40 * 4)
  for (let i = 0; i < 2000; i++) rgba.set([i >> 8, i, 120, 255], 4 * i)
  const raw = { width: 50, height: 40, rgba, scale: 1 }
  const { dir, deps, brief } = setup(200, async () => raw)
  deps.fetch = standIn(200, encodePng(50, 40, rgba)).fake
  writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', maxColours: 8, cell: 1 }))
  await expect(makeArt(brief, deps)).rejects.toThrow('2000 colours')
  expect(existsSync(join(dir, 'hero.png'))).toBe(false)
  deps.clean = clean
  const path = await makeArt(brief, deps)
  expect(JSON.parse(readFileSync(sidecarPath(path), 'utf8'))).toMatchObject({ maxColours: 8, cell: 1 })
  deps.clean = async () => raw
  await expect(reviewArt(path, deps)).rejects.toThrow('2000 colours')
  expect(existsSync(join(dir, 'hero.reimagined.png'))).toBe(false)
})

test('only an actual shrink can mark an ambiguous half-and-half tile as finished', async () => {
  const { deps, brief } = setup(200, clean)
  const rgba = new Uint8Array(128 * 128 * 4)
  for (let i = 0; i < 128 * 128; i++) rgba.set(i % 128 < 64 ? [136, 85, 0, 255] : [0, 170, 68, 255], 4 * i)
  deps.fetch = standIn(200, encodePng(128, 128, rgba)).fake
  writeFileSync(
    brief,
    JSON.stringify({ name: 'hero', prompt: 'test', maxColours: 2, cell: 8, palette: ['#885500', '#00aa44'] }),
  )
  const path = await makeArt(brief, deps)
  const bytes = readFileSync(path)
  expect(bytes.readUInt32BE(16)).toBe(16)
  expect(JSON.parse(readFileSync(sidecarPath(path), 'utf8'))).toMatchObject({
    cell: 1,
    palette: ['#885500', '#00aa44'],
  })
  deps.fetch = standIn(200, bytes).fake
  deps.clean = async (png) => ({ ...(await clean(png, { maxColours: 2, cell: 1 })), scale: 8 })
  await expect(makeArt(brief, deps)).rejects.toThrow('cell: 1')
})

for (const palette of ['resurrect64', ['112233', '#0044AA'], 'ink.json', 'content.json'])
  test(`makeArt applies the brief's palette: ${palette}`, async () => {
    const { dir, deps, brief } = setup(200, clean)
    const colours = ['#112233', '#0044aa']
    if (palette === 'content.json')
      writeFileSync(join(dir, palette), JSON.stringify({ format: 1, kind: 'palette', id: 'ink', colours }))
    if (palette === 'ink.json') writeFileSync(join(dir, 'ink.json'), JSON.stringify({ colours }))
    writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', folder: 'out', cell: 1, palette }))
    const path = await makeArt(brief, deps)
    const expected = palette === 'resurrect64' ? resurrect64 : colours
    expect(JSON.parse(readFileSync(sidecarPath(path), 'utf8')).palette).toEqual(expected)
    const { rgba } = decodePng(readFileSync(path))
    expect(expected).toContain('#' + Buffer.from(rgba.subarray(0, 3)).toString('hex'))
  })

test('invalid palette requests fail before a paid call', async () => {
  const { deps, brief, calls } = setup()
  writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', palette: ['red'] }))
  await expect(makeArt(brief, deps)).rejects.toThrow('#rrggbb')
  writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', palette: '../ink.json' }))
  await expect(makeArt(brief, deps)).rejects.toThrow('local palette JSON')
  expect(calls).toEqual([])
  expect(existsSync(deps.ledger)).toBe(false)
})

test('clean repairs a generated sprite at native size and shrinks a noisy replacement', async () => {
  const { deps, brief } = setup(200, clean)
  const { png } = blownUp()
  deps.fetch = standIn(200, png).fake
  const request = { cell: 8, maxColours: 4, palette: ['#203040', '#e04050', '#f0d080', '#40a060'] }
  writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', ...request }))
  const file = await makeArt(brief, deps)
  const sidecar = readFileSync(sidecarPath(file), 'utf8')
  expect(JSON.parse(sidecar)).toMatchObject(request)
  const finished = decodePng(readFileSync(file))
  expect([finished.width, finished.height]).toEqual([16, 16])
  const edited = finished.rgba.slice()
  edited.set([33, 49, 65, 240])
  const repair = async (input: Uint8Array) => {
    writeFileSync(file, input)
    expect(await main(['clean', file], {}, () => {})).toBe(0)
    const result = decodePng(readFileSync(file))
    expect(result).toEqual(finished)
    expect(checkPixelArt(result, request)).toEqual([])
    expect(readFileSync(sidecarPath(file), 'utf8')).toBe(sidecar)
  }
  await repair(encodePng(16, 16, edited))
  await repair(png)
})

for (const maxColours of [8, 16, 256])
  for (const softEdge of [false, true])
    test(`clean shrinks a noisy replacement with a free palette (${maxColours} colours, ${softEdge ? 'soft' : 'solid'} edges)`, async () => {
      const { deps, brief } = setup(200, clean)
      const { png } = blownUp(softEdge)
      deps.fetch = standIn(200, png).fake
      const request = { cell: 8, maxColours }
      writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', ...request }))
      const file = await makeArt(brief, deps)
      const sidecar = readFileSync(sidecarPath(file), 'utf8')
      const finished = decodePng(readFileSync(file))
      writeFileSync(file, png)
      expect(await main(['clean', file], {}, () => {})).toBe(0)
      const result = decodePng(readFileSync(file))
      expect([result.width, result.height]).toEqual([16, 16])
      expect(result).toEqual(finished)
      expect(checkPixelArt(result, request)).toEqual([])
      expect(readFileSync(sidecarPath(file), 'utf8')).toBe(sidecar)
    })

for (const generated of [true, false])
  test(`clean preserves hand-drawn 2x2 blocks after ${generated ? 'generation' : 'local cleanup'}`, async () => {
    const { deps, dir, brief } = setup(200, clean)
    const request = { cell: 8, maxColours: 8 }
    const { png } = blownUp()
    const file = join(dir, 'hero.png')
    if (generated) {
      deps.fetch = standIn(200, png).fake
      writeFileSync(brief, JSON.stringify({ name: 'hero', prompt: 'test', ...request }))
      expect(await makeArt(brief, deps)).toBe(file)
    } else {
      writeFileSync(sidecarPath(file), JSON.stringify(request))
      writeFileSync(file, png)
      expect(await main(['clean', file], {}, () => {})).toBe(0)
    }

    const rgba = new Uint8Array(16 * 16 * 4)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++)
        rgba.set(((x >> 1) + (y >> 1)) % 2 ? [224, 64, 80, 255] : [32, 48, 64, 255], (y * 16 + x) * 4)
    rgba[3] = 240
    writeFileSync(file, encodePng(16, 16, rgba))
    expect(await main(['clean', file], {}, () => {})).toBe(0)
    rgba[3] = 255
    expect(decodePng(readFileSync(file))).toEqual({ width: 16, height: 16, rgba })
    expect(JSON.parse(readFileSync(sidecarPath(file), 'utf8'))).toMatchObject(request)
  })

test('clean respects an explicit cell of 1 and fills a missing cell only from a detected grid', async () => {
  const { dir } = setup()
  const file = join(dir, 'hero.png')
  const sidecar = sidecarPath(file)
  const mark = { maxColours: 8, steps: ['Cleaned to 16 by 16'] }
  const { png } = blownUp()
  writeFileSync(file, png)
  writeFileSync(sidecar, JSON.stringify({ ...mark, cell: 1 }))
  expect(await main(['clean', file], {}, () => {})).toBe(0)
  const native = decodePng(readFileSync(file))
  expect([native.width, native.height]).toEqual([128, 128])
  expect(checkPixelArt(native, { ...mark, cell: 1 })).toEqual([])

  writeFileSync(file, png)
  writeFileSync(sidecar, JSON.stringify(mark))
  expect(await main(['clean', file], {}, () => {})).toBe(0)
  const shrunk = decodePng(readFileSync(file))
  expect([shrunk.width, shrunk.height]).toEqual([16, 16])
  expect(JSON.parse(readFileSync(sidecar, 'utf8'))).toEqual({ ...mark, cell: 8 })

  writeFileSync(sidecar, JSON.stringify(mark))
  expect(await main(['clean', file], {}, () => {})).toBe(1)
  expect(decodePng(readFileSync(file))).toEqual(shrunk)
})

test('clean shrinks a replacement when only palette mapping reveals the grid', async () => {
  const { dir } = setup()
  const file = join(dir, 'hero.png')
  const mark = { maxColours: 2, cell: 8, palette: ['#000000', '#ffffff'], steps: ['Cleaned to 2 by 2'] }
  const rgba = new Uint8Array(16 * 16 * 4)
  for (let index = 0; index < 256; index++) rgba.set(index % 16 < 8 ? [0, 0, 0, 255] : [255, 255, 255, 255], index * 4)
  rgba[0] = 1
  writeFileSync(file, encodePng(16, 16, rgba))
  writeFileSync(sidecarPath(file), JSON.stringify(mark))
  expect(await main(['clean', file], {}, () => {})).toBe(0)
  const result = decodePng(readFileSync(file))
  expect([result.width, result.height]).toEqual([2, 2])
  expect(checkPixelArt(result, mark)).toEqual([])
})
