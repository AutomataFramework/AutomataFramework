import { z } from 'zod'
import { isSprite } from '../contract/contract.ts'
import { imageAdapter } from './image.ts'

const pixflux = {
  asOf: '2026-12-31',
  source: 'https://api.pixellab.ai/v1/openapi.json',
  prices: 'https://www.pixellab.ai/pixellab-api',
  small: 0.0084,
  medium: 0.00848,
  large: 0.0132,
}
const response = z.object({ image: z.object({ type: z.literal('base64'), base64: z.string() }) })
const side = z.coerce.number().int().min(16).max(400)

export const pixellab = imageAdapter({
  name: 'pixellab',
  label: 'PixelLab',
  host: 'api.pixellab.ai',
  secret: 'PIXELLAB_API_KEY',
  defaultModel: 'pixflux',
  headers: (key) => ({ Authorization: 'Bearer ' + key }),
  request(brief, model, seed) {
    if (brief.outputs.length !== 1 || !isSprite(brief.outputs[0]!.class))
      throw Error('PixelLab accepts only sprite, icon and tileset briefs.')
    if (model !== 'pixflux') throw Error('Use the pixflux model for PixelLab.')
    const frames = brief.request.frames ?? 1
    const width = side.parse(brief.size.width)
    const height = side.parse(brief.size.height)
    const size = { width: width * frames, height }
    const area = size.width * height
    if (!Number.isSafeInteger(frames) || frames < 1 || size.width > 400 || area < 1024)
      throw Error('Use a horizontal strip up to 400 pixels wide with at least 1024 pixels in total.')
    const strip =
      frames > 1 ? ` Draw ${frames} consecutive ${width}x${height} frames in one horizontal strip, without gaps.` : ''
    return {
      path: '/v1/generate-image-pixflux',
      body: { description: brief.prompt + strip, image_size: size, no_background: true, seed },
      size,
      price: area <= 4096 ? pixflux.small : area <= 16384 ? pixflux.medium : pixflux.large,
    }
  },
  extract: (body) => response.parse(body).image.base64.replace(/^data:image\/png;base64,/, ''),
})
