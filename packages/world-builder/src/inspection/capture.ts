import { bakeDigest } from '@automataframework/3d/bake'
import { existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { captureFrames, type FrameRenderer } from './flicker.ts'
import { metrics } from './metrics.ts'
import type { Picture } from '../pictures/picture.ts'
import { writePng } from '../pictures/png.ts'
import { serve } from './serve.ts'

export type Page = {
  goto(url: string): Promise<unknown>
  evaluate<Value, Argument>(read: (argument: Argument) => Value | Promise<Value>, argument: Argument): Promise<Value>
  close(): Promise<void>
}

const name = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/)
const stations = z.array(z.object({ station: name, look: name })).nonempty()
type View = z.infer<typeof stations>[number]
/** Renders inspection frames from named viewing stations. */
type Inspection = FrameRenderer & {
  release?(): void
  stations(id?: string): View[] | Promise<View[]>
}
type Game = { __automata?: { ready: boolean }; __automata3D?: { inspect?: Inspection } }

const decode = (bytes: string) => Buffer.from(bytes, 'base64')

async function frame(page: Page, view: View) {
  const data = await page.evaluate(captureFrames, view)
  const extra = data.layers
  return {
    flicker: data.flicker,
    width: data.width,
    height: data.height,
    pixels: decode(data.pixels),
    layers: extra && {
      ...extra,
      ownerIds: extra.wide ? new Uint16Array(Uint8Array.from(decode(extra.ownerIds)).buffer) : decode(extra.ownerIds),
      depth: decode(extra.depth),
      background: decode(extra.background),
    },
  }
}

function enlarge(image: Picture, scale: number): Picture {
  const width = image.width * scale,
    height = image.height * scale
  const pixels = new Uint32Array(width * height)
  const bytes = image.pixels.byteOffset % 4 === 0 ? image.pixels : new Uint8Array(image.pixels)
  const source = new Uint32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4)
  for (let row = 0; row < image.height; row++) {
    const start = row * scale * width
    for (let column = 0; column < image.width; column++) {
      const offset = start + column * scale
      pixels.fill(source[row * image.width + column]!, offset, offset + scale)
    }
    for (let copy = 1; copy < scale; copy++) pixels.copyWithin(start + copy * width, start, start + width)
  }
  return { width, height, pixels: new Uint8Array(pixels.buffer) }
}

function save(root: string, folder: string, file: string, data: string | Uint8Array) {
  let directory = root
  for (const part of folder.split('/')) {
    directory = join(directory, part)
    const entry = lstatSync(directory, { throwIfNoEntry: false })
    if (!entry) mkdirSync(directory)
    else if (!entry.isDirectory()) throw new Error('Choose an inspection directory without symbolic links.')
  }
  const target = join(directory, file)
  const existing = lstatSync(target, { throwIfNoEntry: false })
  if (existing && (!existing.isFile() || existing.nlink !== 1)) throw new Error('Choose an unlinked inspection file.')
  writeFileSync(target, data)
}

async function capture(page: Page, view: View, root: string, folder: string) {
  const image = await frame(page, view)
  const { width, height, layers } = image
  if (!layers) throw new Error('Supply inspection layers for the first frame.')
  const scale = Math.floor(1920 / Math.max(width, height))
  const native = writePng(image)
  const report = {
    ...view,
    width,
    height,
    scale,
    ...metrics(image, layers),
    flicker: image.flicker,
    picture: bakeDigest(native),
  }
  save(root, folder, 'native.png', native)
  save(root, folder, 'upscaled.png', writePng(enlarge(image, scale)))
  save(root, folder, 'inspect.json', JSON.stringify(report, null, 2) + '\n')
  return report
}

export async function inspect(page: Page, root: string, route: string, output: string, id?: string) {
  const build = join(root, 'dist')
  const frames = new Map<string, Awaited<ReturnType<typeof capture>>>()
  try {
    if (!existsSync(join(build, route, 'index.html'))) throw new Error('Build the game and check the inspection route.')
    await serve(build, async (origin) => {
      await page.goto(origin + route + '?cold&inspect')
      const views = await page.evaluate(async (recipe) => {
        const game = globalThis as Game
        for (let attempt = 0; attempt < 200; attempt++) {
          const inspection = game['__automata3D']?.inspect
          if (inspection && game['__automata']?.ready !== false) return inspection.stations(recipe)
          // oxlint-disable-next-line no-await-in-loop -- wait for game startup
          await new Promise((done) => setTimeout(done, 50))
        }
        if (game['__automata']?.ready === false) throw new Error('The game did not draw its first frame.')
        return []
      }, id)
      const parsed = stations.safeParse(views)
      if (!parsed.success) throw new Error('Provide inspection stations and looks with simple names in the built game.')
      const release = () => page.evaluate(() => (globalThis as Game)['__automata3D']?.inspect?.release?.(), undefined)
      try {
        for (const view of parsed.data) {
          const key = view.station + '/' + view.look
          if (frames.has(key)) throw new Error('Use each station and look pair only once.')
          // oxlint-disable-next-line no-await-in-loop -- one camera serves all stations
          frames.set(key, await capture(page, view, root, output + '/' + key))
        }
      } catch (error) {
        await release().catch(() => undefined)
        throw error
      }
      await release()
    })
    save(root, output, 'inspect.json', JSON.stringify({ frames: Object.fromEntries(frames) }, null, 2) + '\n')
    return [...frames.keys()]
  } finally {
    await page.close()
  }
}
