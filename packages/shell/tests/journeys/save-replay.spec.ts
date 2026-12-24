import { required, leave } from '../lib/fullscreen.ts'
// Step 8, criterion 11a: a replay saved as a video, or one moment of it as a picture (board 4b, placement A: a film
// camera and a camera beside the cross). The test game's round runs out on its lose card (6 s, a walk), the
// replay opens, and each button is pressed by touch, keys or a pad. The files are caught as the browser's downloads
// and read: the picture's size; the video's size, frame count and last frame, decoded with Mediabunny in the page.
import { hold, orientation } from '../lib/turn.ts'
import type { Download, Page } from '@playwright/test'
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { type Way, expect, open, ownCopy, padPress, padStandIn, screenIs, test } from '../lib/fixture.ts'
import { setRoundSeconds } from '../lib/test-game.ts'

type Replay = { tick: number; first: number; last: number }
const replay = (page: Page): Promise<Replay | null> =>
  page.evaluate(() => (window['__automata'] as unknown as { replay(): Replay | null }).replay())
const isTouch = (page: Page): Promise<boolean> => page.evaluate(() => 'ontouchstart' in window)
const canvasSize = (page: Page): Promise<[number, number]> =>
  page
    .locator('canvas')
    .first()
    .evaluate((canvas: HTMLCanvasElement) => [canvas.width, canvas.height])
/** The browser can make an H.264 video of the game's canvas, as the film camera asks. */
const canEncode = (page: Page): Promise<boolean> =>
  page.evaluate(async () => {
    const canvas = document.querySelector('canvas') as HTMLCanvasElement
    if (typeof VideoEncoder === 'undefined') return false
    const size = { width: canvas.width - (canvas.width % 2), height: canvas.height - (canvas.height % 2) }
    return (await VideoEncoder.isConfigSupported({ codec: 'avc1.640034', ...size, framerate: 60 })).supported === true
  })
const mediabunny = join(
  dirname(createRequire(import.meta.url).resolve('mediabunny', { paths: [join(import.meta.dirname, '../..')] })),
  '../bundles/mediabunny.min.cjs',
)

/** A finger held on a point of the picture: the square walks to it. */
const to = (x: number, y: number) => ({ down: ['pointer'], sticks: { pointer: [x, y] } })

/** The test game's round, played until its 6 seconds run out, and its replay opened from the lose card. */
async function openReplay(page: Page, built: string): Promise<{ close(): Promise<void> }> {
  const copy = await ownCopy(built)
  setRoundSeconds(copy.dir, 6)
  await open(page, copy.url)
  await page.evaluate(() => window['__automata'].send('skip'))
  // Half a second still, then back and forth until the time runs out: no two moments a little apart look alike.
  const still = { down: [], sticks: {} }
  const zigzag = Array.from({ length: 20 }, (_, n) => [20, [n % 2 === 0 ? to(600, 60) : to(80, 300)]])
  // Queue the walk at tick zero so the last five ticks never straddle a turn.
  await page.evaluate(
    (runs) => {
      window['__automata'].send('new-game')
      window['__automata'].feedRuns(runs)
    },
    [[30, [still]], ...zigzag],
  )
  await screenIs(page, 'play')
  await screenIs(page, 'lose')
  await page.getByRole('button', { name: 'Watch the replay' }).click()
  await expect(page.locator('.replay-bar')).toBeVisible()
  return copy
}

/** Presses the button named `name` by `way`: a tap or a click; Tab until it has the focus and Enter; or X or Y. */
async function pressSave(
  page: Page,
  way: Way,
  name: 'Save the video' | 'Save a picture of this moment',
): Promise<void> {
  const button = page.getByRole('button', { name, exact: true })
  if (way === 'touch') return (await isTouch(page)) ? button.tap() : button.click()
  if (way === 'pad') return padPress(page, name === 'Save the video' ? 2 : 3)
  for (let tries = 0; tries < 12; tries += 1) {
    // oxlint-disable-next-line no-await-in-loop -- one step at a time, looking after each
    if (await button.evaluate((part) => part === document.activeElement)) return page.keyboard.press('Enter')
    // oxlint-disable-next-line no-await-in-loop
    await page.keyboard.press('Tab')
  }
  throw new Error(`"${name}" could not be reached by Tab.`)
}

/** The file names have spaces; WebKit's downloads write them as underscores, which the checks of a name allow. */
const bytesOf = async (download: Download): Promise<Buffer> => readFileSync(await download.path())

const ways: Way[] = ['touch', 'keys', 'pad']
for (const way of ways)
  test(`11a: by ${way}, the camera saves the moment shown as a PNG at the canvas's size, the HUD and bar left out`, async ({
    page,
    served,
  }) => {
    test.setTimeout(60_000)
    if (way === 'pad') await padStandIn(page)
    const round = await openReplay(page, served.built)
    try {
      test.skip((await isTouch(page)) !== (way === 'touch'), 'touch on touch profiles, keys and the pad on the others')
      // Paused half way: the picture is that moment, and the replay stays there, paused.
      await page.keyboard.press('Space')
      const at = (await replay(page)) as Replay
      const choice = page.getByRole('button', { name: 'Game only' })
      if (way === 'pad') await padPress(page, 9)
      else if (way === 'keys') await choice.press('Enter')
      else await choice.tap()
      await expect(choice).toHaveAttribute('aria-pressed', 'true')
      const picture = page.waitForEvent('download')
      await pressSave(page, way, 'Save a picture of this moment')
      const file = await picture
      await expect(page.locator('.film-saved')).toHaveText('Picture saved to this device: Game only')
      expect(file.suggestedFilename()).toMatch(/^[\w-]+[ _]\d{4}-\d\d-\d\d[ _]\d\d-\d\d[ _]\d+-\d\d\.png$/)
      const bytes = await bytesOf(file)
      // A PNG's own width and height, from its header.
      expect(bytes.subarray(1, 4).toString()).toBe('PNG')
      expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual(await canvasSize(page))
      // The game is in it, not a blank canvas.
      const drawn = await page.evaluate(
        async (png) => {
          const shown = await createImageBitmap(new Blob([new Uint8Array(png)], { type: 'image/png' }))
          // A quarter of each side, so the game's own part keeps its pixels on a picture of any shape.
          const [width, height] = [Math.ceil(shown.width / 4), Math.ceil(shown.height / 4)]
          const small = new OffscreenCanvas(width, height).getContext('2d') as OffscreenCanvasRenderingContext2D
          small.drawImage(shown, 0, 0, width, height)
          const { data } = small.getImageData(0, 0, width, height)
          let unlike = 0
          for (let spot = 0; spot < data.length; spot += 4)
            if ([0, 1, 2].reduce((sum, c) => sum + Math.abs((data[spot + c] ?? 0) - (data[c] ?? 0)), 0) > 90)
              unlike += 1
          return unlike
        },
        [...bytes],
      )
      expect(drawn).toBeGreaterThan(50)
      expect((await replay(page))?.tick).toBe(at.tick)
      // The canvas holds only the game: the HUD, the cross, the buttons and the bar are the page's, over it.
      expect(await page.locator('canvas .hud, canvas .replay-bar, canvas .film-buttons').count()).toBe(0)
    } finally {
      await round.close()
    }
  })

test('11a: the film camera makes the whole round a video: its size the canvas, a frame a tick, its last frame the end', async ({
  page,
  served,
}) => {
  test.setTimeout(120_000)
  const round = await openReplay(page, served.built)
  try {
    test.skip(test.info().project.name === 'small-phone', 'walked on the computer (Chromium) and the tablet (WebKit)')
    if (!(await canEncode(page))) {
      // Where the browser cannot encode H.264, the film camera is not there; the camera is.
      await expect(page.getByRole('button', { name: 'Save a picture of this moment', exact: true })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Save the video', exact: true })).toHaveCount(0)
      return
    }
    const { first, last } = (await replay(page)) as Replay
    await page.getByRole('button', { name: 'Game only' }).click()
    // At the end, the camera's picture: the canvas alone at the moment the video's last frame must show.
    await expect.poll(async () => (await replay(page))?.tick, { timeout: 15_000 }).toBe(last)
    const picture = page.waitForEvent('download')
    await pressSave(page, 'touch', 'Save a picture of this moment')
    const end = await bytesOf(await picture)
    const video = page.waitForEvent('download', { timeout: 90_000 })
    await pressSave(page, 'touch', 'Save the video')
    // While it saves: the saving bar with Stop; the line, the speeds, the two buttons and the cross are put away.
    await expect(page.locator('.film-bar')).toContainText('Saving the video')
    await expect(page.locator('.replay-bar .line, .replay-bar .speeds, .replay-bar button.play')).toHaveCount(0)
    for (const selector of ['.film-buttons', '.save-choice', '.hud .cross']) {
      // oxlint-disable-next-line no-await-in-loop -- each control keeps its box
      await expect(page.locator(selector)).toHaveCSS('visibility', 'hidden')
    }
    const file = await video
    expect(file.suggestedFilename()).toMatch(/^[\w-]+[ _]\d{4}-\d\d-\d\d[ _]\d\d-\d\d\.mp4$/)
    await expect(page.locator('.film-saved')).toHaveText('Video saved to this device: Game only')
    await expect(page.locator('.replay-bar .line')).toBeVisible()
    expect((await replay(page))?.tick).toBe(last)
    // Read back in the page: its track's size and frames, and how near its last and first frames are to the end.
    await page.addScriptTag({ content: readFileSync(mediabunny, 'utf8') })
    const read = await page.evaluate(
      async ({ video: bytes, end: shot }) => {
        const { Input, BufferSource, ALL_FORMATS, CanvasSink, AudioSampleSink } = (
          window as unknown as { Mediabunny: typeof import('mediabunny') }
        ).Mediabunny
        const input = new Input({ source: new BufferSource(new Uint8Array(bytes)), formats: ALL_FORMATS })
        const track = await input.getPrimaryVideoTrack()
        if (!track) return null
        const stats = await track.computePacketStats()
        // 160 px wide at the video's own shape: a tall picture (an upright tablet) keeps its pixels.
        const [width, height] = [160, Math.round((160 * track.codedHeight) / track.codedWidth)]
        const sink = new CanvasSink(track, { width, height, fit: 'fill' })
        const pixels = async (at: number): Promise<Uint8ClampedArray> => {
          const frame = await sink.getCanvas(at)
          const canvas = frame?.canvas as HTMLCanvasElement | OffscreenCanvas
          return (canvas.getContext('2d') as CanvasRenderingContext2D).getImageData(0, 0, width, height).data
        }
        const endPicture = await createImageBitmap(new Blob([new Uint8Array(shot)], { type: 'image/png' }))
        const scaled = new OffscreenCanvas(width, height).getContext('2d') as OffscreenCanvasRenderingContext2D
        scaled.drawImage(endPicture, 0, 0, width, height)
        const want = scaled.getImageData(0, 0, width, height).data
        // How many of the small picture's pixels differ plainly from the end's look (compression moves each a little).
        const apart = (have: Uint8ClampedArray, reference: Uint8ClampedArray = want): number => {
          let differ = 0
          for (let at = 0; at < have.length; at += 4) {
            const off = [0, 1, 2].reduce((sum, c) => sum + Math.abs((have[at + c] ?? 0) - (reference[at + c] ?? 0)), 0)
            if (off > 90) differ += 1
          }
          return differ
        }
        const duration = await track.computeDuration()
        // Its sound: the loudest sample of the whole track (0 is silence, 1 the loudest a sample can be).
        const sound = await input.getPrimaryAudioTrack()
        let loudest = 0
        if (sound)
          for await (const sample of new AudioSampleSink(sound).samples()) {
            const samples = sample.toAudioBuffer().getChannelData(0)
            for (const value of samples) loudest = Math.max(loudest, Math.abs(value))
            sample.close()
          }
        const lastFrame = await pixels(duration - 0.001)
        return {
          sound: sound && { codec: sound.codec, duration: await sound.computeDuration(), loudest },
          duration,
          size: [track.codedWidth, track.codedHeight],
          frames: stats.packetCount,
          codec: await track.getCodecParameterString(),
          lastApart: apart(lastFrame),
          movement: apart(await pixels(duration - 2 / 60 - 0.001), lastFrame),
          firstApart: apart(await pixels(0)),
          fiveBefore: apart(await pixels(duration - 5 / 60 - 0.001)),
        }
      },
      { video: [...(await bytesOf(file))], end: [...end] },
    )
    expect(read?.codec).toMatch(/^avc1\./)
    // H.264 takes an even width and height: a canvas that fills an odd box gives up its last column or row.
    expect(read?.size).toEqual((await canvasSize(page)).map((side) => side - (side % 2)))
    expect(read?.frames).toBe(last - first)
    // The round's sound is in it: AAC where the browser can make it, else Opus; as long as the picture; not silent.
    expect(read?.sound?.codec).toMatch(/^(aac|opus)$/)
    expect(Math.abs((read?.sound?.duration ?? 0) - (read?.duration ?? 99))).toBeLessThan(0.1)
    expect(read?.sound?.loudest ?? 0).toBeGreaterThan(0.01)
    // While the square walks, the final three ticks must not all reuse the same canvas snapshot.
    expect(read?.movement ?? 0).toBeGreaterThan(0)
    // The last frame is the end: nearer the end's picture than the frame five ticks before it, or the first, is.
    expect(read?.lastApart ?? 999).toBeLessThan((read?.fiveBefore ?? 0) / 1.5)
    expect(read?.lastApart ?? 999).toBeLessThan((read?.firstApart ?? 0) / 1.5)
  } finally {
    await round.close()
  }
})

for (const way of ['touch', 'keys', 'pad'] as Way[])
  test(`11a: by ${way}, Stop ends a video at once and saves nothing; the replay is as it was`, async ({
    page,
    served,
  }) => {
    test.setTimeout(60_000)
    if (way === 'pad') await padStandIn(page)
    const round = await openReplay(page, served.built)
    try {
      test.skip((await isTouch(page)) !== (way === 'touch'), 'touch on touch profiles, keys and the pad on the others')
      test.skip(!(await canEncode(page)), 'no film camera where the browser cannot encode H.264')
      await page.keyboard.press('Space')
      const at = (await replay(page)) as Replay
      const uncovered = () => page.evaluate(() => window['__automata'].view().uncovered)
      const before = await uncovered()
      let saved = 0
      page.on('download', () => void (saved += 1))
      await pressSave(page, way, 'Save the video')
      await expect(page.locator('.film-bar')).toBeVisible()
      expect(await uncovered()).toEqual(before)
      await expect(page.locator('.hud')).toHaveAttribute('aria-hidden', 'true')
      if (way === 'touch') await page.getByRole('button', { name: 'Stop', exact: true }).tap()
      else if (way === 'pad') await padPress(page, 1)
      else await page.keyboard.press('Escape')
      await expect(page.locator('.film-bar')).toHaveCount(0)
      await expect(page.locator('.replay-bar .line')).toBeVisible()
      await page.waitForTimeout(1500)
      expect(await uncovered()).toEqual(before)
      if (way === 'keys') await expect(page.locator('.film-video')).toBeFocused()
      expect(saved).toBe(0)
      await expect(page.locator('.film-saved')).toHaveCount(0)
      expect((await replay(page))?.tick).toBe(at.tick)
      // Escape or B stopped the video only: the replay is still open.
      expect(await replay(page)).not.toBeNull()
    } finally {
      await round.close()
    }
  })

// Design round F1: the saved sign wraps inside the game and stays clear of the two buttons and the cross, in the
// longest shipped words (Spanish) at the biggest text, on a small phone and in the example's 212 px box; with the
// dyslexia letters too, where the box's sign reaches down to the replay bar and must show over it.
for (const viewport of [
  { width: 360, height: 640 },
  { width: 640, height: 212 },
])
  for (const readableFont of [false, true])
    test(`11a: at ${viewport.width}x${viewport.height}, in Spanish at text 2${readableFont ? ' with dyslexia letters' : ''}, the saved sign is whole and clear of the buttons`, async ({
      page,
      served,
    }) => {
      test.setTimeout(60_000)
      await page.setViewportSize(viewport)
      await page.addInitScript(
        (settings) => localStorage.setItem('automata:test-game:settings', JSON.stringify(settings)),
        { language: 'es', languagePicked: true, textSize: 2, readableFont },
      )
      const copy = await ownCopy(served.built)
      setRoundSeconds(copy.dir, 6)
      try {
        await open(page, copy.url)
        await page.evaluate(() => window['__automata'].send('skip'))
        await page.evaluate(() => window['__automata'].send('new-game'))
        await screenIs(page, 'play')
        await page.evaluate(() => window['__automata'].feedRuns([[400, [{ down: [], sticks: {} }]]]))
        await screenIs(page, 'lose')
        await page.evaluate(() => window['__automata'].send('watch-replay'))
        await expect(page.locator('.replay-bar')).toBeVisible()
        await page.keyboard.press('Space')
        // Encoding the whole screen and handing the PNG to the browser precede the two-second sign.
        const picture = page.waitForEvent('download')
        await page.locator('.film-buttons button').last().dispatchEvent('click')
        expect((await picture).suggestedFilename()).toMatch(/\.png$/)
        const sign = page.locator('.film-saved')
        await expect(sign).toHaveText('Imagen guardada en este dispositivo: Pantalla completa')
        const seen = await sign.evaluate((shown) => ({
          choice: document.querySelector('.save-choice')!.getBoundingClientRect().toJSON() as DOMRect,
          sign: shown.getBoundingClientRect().toJSON() as DOMRect,
          game: document.querySelector('.automata-shell')?.getBoundingClientRect().toJSON() as DOMRect,
          buttons: [
            ...document.querySelectorAll('.automata-shell .film-buttons button, .automata-shell .hud .cross'),
          ].map((button) => button.getBoundingClientRect().toJSON() as DOMRect),
          cut: shown.scrollWidth > shown.clientWidth + 1 || shown.scrollHeight > shown.clientHeight + 1,
          bar: document.querySelector('.automata-shell .replay-bar')?.getBoundingClientRect().toJSON() as DOMRect,
          // Drawn over the bar: the sign has a stacking order above it (the bar is drawn after it, with none).
          over:
            Number(getComputedStyle(shown).zIndex) >
            (Number(getComputedStyle(document.querySelector('.automata-shell .replay-bar') as Element).zIndex) || 0),
        }))
        expect(seen.choice.bottom).toBeLessThanOrEqual(seen.bar.top)
        if (seen.sign.bottom > seen.bar.top && seen.sign.top < seen.bar.bottom)
          expect(seen.over, 'the sign reaches the replay bar, so it must show over it').toBe(true)
        expect(seen.sign.left).toBeGreaterThanOrEqual(seen.game.left)
        expect(seen.sign.right).toBeLessThanOrEqual(seen.game.right)
        expect(seen.sign.top).toBeGreaterThanOrEqual(seen.game.top)
        expect(seen.sign.bottom).toBeLessThanOrEqual(seen.game.bottom)
        expect(seen.cut).toBe(false)
        expect(seen.buttons.length).toBeGreaterThanOrEqual(2)
        for (const button of seen.buttons) {
          const apart =
            seen.sign.right <= button.left ||
            seen.sign.left >= button.right ||
            seen.sign.bottom <= button.top ||
            seen.sign.top >= button.bottom
          expect(apart, `the sign ${JSON.stringify(seen.sign)} meets a button ${JSON.stringify(button)}`).toBe(true)
        }
      } finally {
        await copy.close()
      }
    })

test('11a: the two buttons are named for a screen reader, and the cross keeps its name beside them', async ({
  page,
  served,
}) => {
  const round = await openReplay(page, served.built)
  try {
    test.skip(await isTouch(page), 'walked once, on the computer')
    await expect(page.getByRole('button', { name: 'Save a picture of this moment', exact: true })).toBeVisible()
    if (await canEncode(page))
      await expect(page.getByRole('button', { name: 'Save the video', exact: true })).toBeVisible()
    await expect(page.locator('.hud button[aria-label="Close"]')).toBeVisible()
    // Beside the cross, top right, never over it.
    const cross = (await page.locator('.hud button[aria-label="Close"]').boundingBox()) as { x: number; y: number }
    const camera = (await page
      .getByRole('button', { name: 'Save a picture of this moment', exact: true })
      .boundingBox()) as { x: number; y: number; width: number }
    expect(camera.x + camera.width).toBeLessThanOrEqual(cross.x)
    expect(Math.abs(camera.y - cross.y)).toBeLessThan(2)
  } finally {
    await round.close()
  }
})

test('B27: a round replays to its hash and both placed sounds are centred in its saved video', async ({
  page,
  served,
}) => {
  const copy = await ownCopy(served.built)
  try {
    setRoundSeconds(copy.dir, 2)
    await open(page, copy.url)
    await page.evaluate(() => {
      const api = window['__automata']
      api.send('skip')
      api.send('new-game')
      api.feedRuns([[120, [{ down: ['placed'], sticks: {} }]]])
    })
    await screenIs(page, 'lose')
    const hash = await page.evaluate(() => window['__automata'].hash())
    await page.getByRole('button', { name: 'Watch the replay' }).click()
    await expect.poll(async () => (await replay(page))?.tick).toBe(120)
    expect(await page.evaluate(() => window['__automata'].hash())).toBe(hash)
    const download = page.waitForEvent('download')
    await pressSave(page, 'touch', 'Save the video')
    const bytes = await bytesOf(await download)
    await page.addScriptTag({ content: readFileSync(mediabunny, 'utf8') })
    const sounds = await page.evaluate(
      async (video) => {
        const { Input, BufferSource, ALL_FORMATS, AudioSampleSink } = (
          window as unknown as { Mediabunny: typeof import('mediabunny') }
        ).Mediabunny
        const input = new Input({ source: new BufferSource(new Uint8Array(video)), formats: ALL_FORMATS })
        const track = await input.getPrimaryAudioTrack()
        if (!track) throw new Error('The saved video has no audio track.')
        const levels = [
          { left: 0, right: 0 },
          { left: 0, right: 0 },
        ]
        for await (const sample of new AudioSampleSink(track).samples()) {
          const buffer = sample.toAudioBuffer()
          const left = buffer.getChannelData(0)
          const right = buffer.getChannelData(1)
          for (let frame = 0; frame < buffer.length; frame++) {
            const time = sample.timestamp + frame / buffer.sampleRate
            if (Math.abs((time % 1) - 0.5) > 0.15) continue
            const level = levels[Math.floor(time)]!
            level.left += left[frame]! ** 2
            level.right += right[frame]! ** 2
          }
          sample.close()
        }
        return levels
      },
      [...bytes],
    )
    for (const { left, right } of sounds) {
      expect(left).toBeGreaterThan(0.01)
      expect(Math.sqrt(right / left)).toBeCloseTo(1, 2)
    }
  } finally {
    await copy.close()
  }
})

test('G59 · leaving full screen pauses a replay and cancels a video without a download', async ({ page, served }) => {
  await required(page, 'inside')
  const round = await openReplay(page, served.built)
  try {
    await leave(page)
    const card = page.getByRole('dialog')
    await expect(card).toBeVisible()
    const tick = async () => (await replay(page))!.tick
    const before = await tick()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(250)
    expect(await tick()).toBe(before)
    await card.getByRole('button', { name: 'Back to full screen' }).click()
    await expect.poll(tick).toBeGreaterThan(before)
    if (!(await canEncode(page))) return
    const downloads: Download[] = []
    page.on('download', (download) => downloads.push(download))
    await pressSave(page, 'touch', 'Save the video')
    await expect(page.locator('.film-bar')).toBeVisible()
    await leave(page)
    await expect(card).toBeVisible()
    await expect(page.locator('.film-bar')).toHaveCount(0)
    // The card hides the bar at once; the film has ended once the shell drops its mark.
    await expect(page.locator('[data-filming]')).toHaveCount(0)
    const stopped = await tick()
    await page.waitForTimeout(250)
    expect(await tick()).toBe(stopped)
    await card.getByRole('button', { name: 'Back to full screen' }).click()
    await expect.poll(tick).toBeGreaterThan(stopped)
    await expect(page.locator('.film-bar')).toHaveCount(0)
    expect(downloads).toHaveLength(0)
  } finally {
    await round.close()
  }
})

test('G59 · turning pauses a replay and cancels a video without a download', async ({ page, served }) => {
  test.skip(!(await page.evaluate(() => matchMedia('(pointer: coarse)').matches)), 'Touch screens only')
  await orientation(page)
  const round = await openReplay(page, served.built)
  try {
    await hold(page, 'portrait')
    const card = page.getByRole('alertdialog')
    await expect(card).toBeVisible()
    const tick = async () => (await replay(page))!.tick
    const before = await tick()
    await page.keyboard.press('ArrowRight')
    await page.waitForTimeout(250)
    expect(await tick()).toBe(before)
    await hold(page, 'landscape')
    await expect.poll(tick).toBeGreaterThan(before)
    if (!(await canEncode(page))) return
    const downloads: Download[] = []
    page.on('download', (download) => downloads.push(download))
    await pressSave(page, 'touch', 'Save the video')
    await expect(page.locator('.film-bar')).toBeVisible()
    await hold(page, 'portrait')
    await expect(card).toBeVisible()
    await expect(page.locator('.film-bar')).toHaveCount(0)
    // The card hides the bar at once; the film has ended once the shell drops its mark.
    await expect(page.locator('[data-filming]')).toHaveCount(0)
    const stopped = await tick()
    await page.waitForTimeout(250)
    expect(await tick()).toBe(stopped)
    await hold(page, 'landscape')
    await expect.poll(tick).toBeGreaterThan(stopped)
    await expect(page.locator('.film-bar')).toHaveCount(0)
    expect(downloads).toHaveLength(0)
  } finally {
    await round.close()
  }
})
