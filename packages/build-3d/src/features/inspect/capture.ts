import { createHash } from 'node:crypto'
import { existsSync, lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { z } from 'zod'
import { flicker } from '../inspect-metrics/flicker.ts'
import { type Layers, metrics } from '../inspect-metrics/metrics.ts'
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
export type Inspection3D = {
  release?(): void
  stations(id?: string): View[] | Promise<View[]>
  render(view: View & { offset: number; layers: boolean }): Promise<Picture & { layers?: Layers }>
}
type Game = { __automata3D?: { inspect?: Inspection3D } }

const decode = (bytes: string) => Buffer.from(bytes, 'base64')

async function frame(page: Page, view: View, offset: number, layers = false) {
  const data = await page.evaluate(
    async (request) => {
      const image = await (globalThis as Game)['__automata3D']!.inspect!.render(request)
      // oxlint-disable-next-line unicorn/consistent-function-scoping -- evaluated in the game page
      const encode = (bytes: Uint8Array) => (bytes as Uint8Array & { toBase64(): string }).toBase64()
      const extra = request.layers && image.layers
      return {
        width: image.width,
        height: image.height,
        pixels: encode(image.pixels),
        layers: extra
          ? {
              ...extra,
              ownerIds: encode(
                new Uint8Array(extra.ownerIds.buffer, extra.ownerIds.byteOffset, extra.ownerIds.byteLength),
              ),
              wide: extra.ownerIds instanceof Uint16Array,
              background: encode(extra.background),
              depth: encode(extra.depth),
            }
          : undefined,
      }
    },
    { ...view, offset, layers },
  )
  const extra = data.layers
  return {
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
  const pixels = new Uint8Array(width * height * 4)
  for (let row = 0; row < height; row++) {
    for (let column = 0; column < width; column++) {
      const source = 4 * (Math.floor(row / scale) * image.width + Math.floor(column / scale))
      pixels.set(image.pixels.subarray(source, source + 4), (row * width + column) * 4)
    }
  }
  return { width, height, pixels }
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
  const image = await frame(page, view, 0, true)
  const { width, height, layers } = image
  if (!layers) throw new Error('Supply inspection layers for the first frame.')
  const scale = Math.floor(1920 / Math.max(width, height))
  if (scale < 1) throw new Error('Choose a native size no longer than 1,920 pixels.')
  const native = writePng(image)
  const report = {
    ...view,
    width,
    height,
    scale,
    ...metrics(image, layers),
    flicker: await flicker(image, (offset) => frame(page, view, offset)),
    picture: createHash('sha256').update(native).digest('hex'),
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
      await page.goto(origin + route)
      const views = await page.evaluate(async (recipe) => {
        const game = globalThis as Game
        for (let attempt = 0; attempt < 200; attempt++) {
          const inspection = game['__automata3D']?.inspect
          if (inspection) return inspection.stations(recipe)
          // oxlint-disable-next-line no-await-in-loop -- wait for game startup
          await new Promise((done) => setTimeout(done, 50))
        }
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
