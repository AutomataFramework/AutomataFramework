import { z } from 'zod'
import { md5Checksum } from '../checksum.ts'
import { defineAssetAdapter, type AdapterContext, type AssetAdapter } from '../contract/contract.ts'
import { packGlb } from './glb-pack.ts'
import { intermediate, limit, retry } from './http.ts'
import { radiancePng } from './radiance.ts'

const api = 'api.polyhaven.com'
const delivery = 'dl.polyhaven.org'
const slug = z.string().regex(/^[a-zA-Z0-9_-]+$/)
const file = z.object({ url: z.string(), md5: z.string() })
const entry = file.extend({ include: z.record(z.string(), file).optional() })
const record = z.record(z.string(), z.unknown())
const types: Record<string, string> = { pbr: 'textures', hdri: 'hdris', model3D: 'models' }
const maps: Record<string, string> = { albedo: 'Diffuse', normal: 'nor_gl', orm: 'arm', height: 'Displacement' }
const sourceUrl = (id: string) => 'https://polyhaven.com/a/' + id

async function query(context: AdapterContext, path: string): Promise<unknown> {
  const response = await retry(context, () => context.http(new Request('https://' + api + path)))
  return response.json()
}

async function download(context: AdapterContext, { url, md5 }: z.infer<typeof file>, map = false) {
  const link = new URL(url)
  if (link.protocol !== 'https:' || link.host !== delivery || link.username || link.password)
    throw Error('Use a Poly Haven HTTPS download without credentials.')
  const bytes = map
    ? await retry(context, () => context.download(url))
    : await intermediate(await retry(context, () => context.http(new Request(link))))
  if (md5Checksum(bytes) !== md5.toLowerCase()) throw Error('Poly Haven file checksum mismatch.')
  return bytes
}

async function model(context: AdapterContext, main: z.infer<typeof entry>) {
  const bytes = await download(context, main)
  const gltf = JSON.parse(new TextDecoder().decode(bytes))
  const files = new Map<string, Uint8Array>()
  let size = 0
  for (const [path, part] of Object.entries(main.include ?? {})) {
    // oxlint-disable-next-line no-await-in-loop -- Bound concurrent downloads to one model part.
    const data = await download(context, part)
    size += data.length
    if (size > limit) throw Error('Model exceeds 512 MB.')
    files.set(path, data)
  }
  return packGlb(gltf, files)
}

export const polyhaven: AssetAdapter = defineAssetAdapter({
  name: 'polyhaven',
  label: 'Poly Haven',
  capabilities: ['pbr', 'hdri', 'model3D'],
  authMode: 'none',
  source: 'stock',
  hosts: [api, delivery],
  async search(brief, { words, limit: maximum }, context) {
    const path = '/search?q=' + encodeURIComponent(words) + '&t=' + types[brief.capability] + '&limit=' + maximum
    const response = await query(context, path)
    const results = Array.isArray(response) ? response : (record.parse(response).results ?? response)
    const ids = Array.isArray(results) ? results : Object.keys(record.parse(results))
    return Promise.all(
      ids.slice(0, maximum).map(async (value) => {
        const id = slug.parse(value)
        const info = record.parse(await query(context, '/info/' + id))
        const title = typeof info.name === 'string' && info.name ? info.name : id
        return { id, title, sourceUrl: sourceUrl(id), license: 'CC0-1.0' }
      }),
    )
  },
  async generate(brief, options, context) {
    const id = options.pick?.replace(/^polyhaven:/, '')
    if (!id || !slug.safeParse(id).success) throw Error('Choose a valid Poly Haven asset id.')
    if (brief.outputs.some((output) => output.class === 'emissive')) throw Error('This source has no emissive map.')
    const manifest = record.parse(await query(context, '/files/' + id))
    function select(key: string, format: string) {
      const group = z.object({ '1k': record }).safeParse(manifest[key])
      const chosen = entry.safeParse(group.success && group.data['1k'][format])
      if (!chosen.success) throw Error('Missing Poly Haven 1k ' + key + ' file.')
      return chosen.data
    }
    const files = await Promise.all(
      brief.outputs.map(async ({ class: kind }) => {
        const name = id + '.' + kind
        if (brief.capability === 'model3D')
          return { class: kind, name: name + '.glb', bytes: await model(context, select('gltf', 'gltf')) }
        const bytes =
          brief.capability === 'hdri'
            ? radiancePng(await download(context, select('hdri', 'hdr')))
            : await download(context, select(maps[kind]!, 'png'), true)
        return { class: kind, name: name + '.png', bytes }
      }),
    )
    return {
      files,
      provenance: {
        provider: 'Poly Haven',
        model: null,
        sourceUrl: sourceUrl(id),
        license: 'CC0-1.0',
        prompt: null,
        seed: null,
        costUsd: 0,
      },
    }
  },
})
