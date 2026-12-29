import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { encodePng } from '../lib/png.ts'
import { checkedMark, UNFAKE, type Cleaned } from './clean/clean.ts'
import { loadPalette } from '../palette/read.ts'
import { validateRequest } from '../pixels/request.ts'
import type { PixelArtRequest } from '../pixel-cleanup/index.ts'
import { type Sidecar, writeSidecar } from './sidecar.ts'
import { falPicture, type Outside } from './fal.ts'
import { addLine, checkSpend } from './ledger.ts'
import { MODELS, SIZE } from './models.ts'

/** A brief: what to draw. `folder` is where the picture goes, next to the brief when left out. */
export type Brief = {
  name: string
  prompt: string
  seed?: number
  folder?: string
  maxColours?: number
  palette?: string | readonly string[]
  cell?: number
}

/** Everything outside the code, handed in, so tests stand in for fal.ai, the cleaner, the clock and chance. */
export type Deps = Outside & {
  ledger: string
  now: () => Date
  seed: () => number
  clean: (png: Uint8Array, request: PixelArtRequest) => Promise<Cleaned>
}

function readBrief(path: string): Brief {
  const brief = JSON.parse(readFileSync(path, 'utf8')) as Partial<Brief>
  if (typeof brief.name !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(brief.name))
    throw new Error('The brief needs a "name" in small letters, numbers and dashes, like "hero-run".')
  if (typeof brief.prompt !== 'string' || brief.prompt.trim() === '')
    throw new Error('The brief needs a "prompt": the words that say what to draw.')
  if (brief.seed !== undefined && !Number.isInteger(brief.seed))
    throw new Error('The brief\'s "seed" must be a whole number.')
  return { ...(brief as Brief), folder: resolve(dirname(path), brief.folder ?? '.') }
}

// Runs one paid call: checks the month's spend first, and adds a ledger line whether the picture is kept or not.
async function paidCall<Value>(
  deps: Deps,
  model: string,
  cost: number,
  name: string,
  work: () => Promise<Value>,
): Promise<Value> {
  checkSpend(deps.ledger, cost, deps.now())
  let kept = false
  try {
    const result = await work()
    kept = true
    return result
  } finally {
    addLine(deps.ledger, { at: deps.now().toISOString(), model, name, cost, kept })
  }
}

/**
 * Makes one picture from a brief: fal.ai, then the pixel-art pipeline. Gives back the picture's path.
 * @param briefPath - Path to the art brief.
 * @param deps - Services for generation and accounting.
 */
export async function makeArt(briefPath: string, deps: Deps): Promise<string> {
  const brief = readBrief(briefPath)
  const request = {
    maxColours: brief.maxColours ?? 256,
    ...(brief.palette !== undefined ? { palette: loadPalette(brief.palette, dirname(briefPath)) } : {}),
    ...(brief.cell !== undefined ? { cell: brief.cell } : {}),
  }
  validateRequest(request)
  const { id, cost } = MODELS.sprite
  const seed = brief.seed ?? deps.seed()
  return paidCall(deps, id, cost, brief.name, async () => {
    const made = await falPicture(deps, id, {
      prompt: brief.prompt,
      seed,
      image_size: { width: SIZE, height: SIZE },
      output_format: 'png',
      enable_prompt_expansion: false,
    })
    const picture = await deps.clean(made.png, request)
    const mark = checkedMark(made.png, picture, request)
    const folder = brief.folder ?? '.'
    mkdirSync(folder, { recursive: true })
    const path = join(folder, `${brief.name}.png`)
    writeFileSync(path, encodePng(picture.width, picture.height, picture.rgba))
    writeSidecar(path, {
      ...mark,
      prompt: brief.prompt,
      model: id,
      seed: made.seed,
      madeAt: deps.now().toISOString(),
      steps: [
        `fal.ai ${id}, ${SIZE} by ${SIZE}`,
        `unfake.js ${UNFAKE.commit.slice(0, 7)}: ${picture.scale} times too big, made ${picture.width} by ${picture.height}`,
        `At most ${mark.maxColours} colours`,
      ],
      cost,
    })
    return path
  })
}

const REIMAGINE =
  'Reimagine this pixel-art picture: keep its subject, pose and colours, and make it read clearly at a small size.'

/**
 * The review step: fal.ai reimagines a picture, and its answer is saved beside it as `<name>.reimagined.png`.
 * @param picturePath - Image to review.
 * @param deps - Services for image review and accounting.
 * @param prompt - Instructions for reimagining the image.
 */
export async function reviewArt(picturePath: string, deps: Deps, prompt = REIMAGINE): Promise<string> {
  const { id, cost } = MODELS.reimagine
  const name = basename(picturePath).replace(/\.png$/i, '')
  const seed = deps.seed()
  return paidCall(deps, id, cost, `${name} (review)`, async () => {
    const dataUri = `data:image/png;base64,${readFileSync(picturePath).toString('base64')}`
    const made = await falPicture(deps, id, {
      prompt,
      seed,
      image_urls: [dataUri],
      image_size: { width: SIZE, height: SIZE },
      output_format: 'png',
      enable_prompt_expansion: false,
    })
    const path = join(dirname(picturePath), `${name}.reimagined.png`)
    const request = { maxColours: 256 }
    const picture = await deps.clean(made.png, request)
    const sidecar: Sidecar = {
      ...checkedMark(made.png, picture, request),
      prompt,
      model: id,
      seed: made.seed,
      madeAt: deps.now().toISOString(),
      steps: [`fal.ai ${id}, from ${basename(picturePath)}`, 'Cleaned to at most 256 colours'],
      cost,
    }
    writeFileSync(path, encodePng(picture.width, picture.height, picture.rgba))
    writeSidecar(path, sidecar)
    return path
  })
}
