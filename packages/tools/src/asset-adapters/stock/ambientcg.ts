import { unzipSync } from 'fflate'
import { z } from 'zod'
import { defineAssetAdapter, type AdapterContext, type AssetAdapter } from '../contract/contract.ts'
import { intermediate, limit, retry } from './http.ts'
import { packOrm } from './orm.ts'

const api = 'ambientcg.com'
const delivery = 'acg-download.struffelproductions.com'
const origin = 'https://' + api
const sourceUrl = (id: string) => origin + '/a/' + id
const slug = z.string().regex(/^[a-zA-Z0-9_-]+$/)
const asset = z.object({ assetId: slug, displayName: z.string().nullish(), downloadFolders: z.unknown().optional() })
const downloads = z.array(z.object({ attribute: z.string(), downloadLink: z.string() }))
const categories = z.object({ zip: z.object({ downloads }) })
const folders = z.object({ default: z.object({ downloadFiletypeCategories: categories }) })
const suffixes: Record<string, string> = { albedo: 'Color', normal: 'NormalGL', height: 'Displacement' }

async function materials(context: AdapterContext, query: string) {
  const url = origin + '/api/v2/full_json?type=Material&' + query + '&include=downloadData'
  const response = await retry(context, () => context.http(new Request(url)))
  return z.object({ foundAssets: z.array(asset) }).parse(await response.json()).foundAssets
}

async function download(context: AdapterContext, link: string) {
  function request(url: URL, host: string) {
    if (url.protocol !== 'https:' || url.host !== host || url.username || url.password)
      throw Error('Use an ambientCG HTTPS download without credentials.')
    return retry(context, () => context.http(new Request(url, { redirect: 'manual' })))
  }
  const url = new URL(link)
  let response = await request(url, api)
  if (!response.ok) {
    const location = response.headers.get('location')
    await response.body?.cancel()
    if (!location) throw Error('Missing ambientCG download location.')
    response = await request(new URL(location, url), delivery)
    if (!response.ok) {
      await response.body?.cancel()
      throw Error('Unexpected second ambientCG redirect.')
    }
  }
  return intermediate(response)
}

function archive(bytes: Uint8Array) {
  const names: string[] = []
  const maps = new Map<string, string>()
  let size = 0
  const entries = unzipSync(bytes, {
    filter({ name, originalSize }) {
      names.push(name)
      const suffix = /_(Color|NormalGL|Displacement|AmbientOcclusion|Roughness|Metalness)\.png$/i.exec(name)?.[1]
      if (!suffix) return false
      const key = suffix.toLowerCase()
      if (maps.has(key)) throw Error('Duplicate ambientCG map: ' + name)
      maps.set(key, name)
      size += originalSize
      if (size > limit) throw Error('Unpacked ambientCG maps exceed 512 MB.')
      return true
    },
  })
  function find(suffix: string) {
    const name = maps.get(suffix.toLowerCase())
    return name === undefined ? undefined : entries[name]
  }
  function required(suffix: string) {
    const file = find(suffix)
    if (!file) throw Error('Missing _' + suffix + '.png in ambientCG archive. Found: ' + names.join(', '))
    return file
  }
  return (kind: string) =>
    kind === 'orm'
      ? packOrm(required('Roughness'), find('AmbientOcclusion'), find('Metalness'))
      : required(suffixes[kind]!)
}

export const ambientcg: AssetAdapter = defineAssetAdapter({
  name: 'ambientcg',
  label: 'ambientCG',
  capabilities: ['pbr'],
  authMode: 'none',
  source: 'stock',
  hosts: [api, delivery],
  async search(_, { words, limit: maximum }, context) {
    const results = await materials(context, 'q=' + encodeURIComponent(words) + '&limit=5')
    return results.slice(0, maximum).map(({ assetId: id, displayName }) => ({
      id,
      title: displayName || id,
      sourceUrl: sourceUrl(id),
      license: 'CC0-1.0',
    }))
  },
  async generate(brief, options, context) {
    const id = options.pick?.replace(/^ambientcg:/, '')
    if (!id || !slug.safeParse(id).success) throw Error('Choose a valid ambientCG asset id.')
    if (brief.outputs.some((output) => output.class === 'emissive')) throw Error('This source has no emissive map.')
    const results = await materials(context, 'id=' + id)
    const selected = results.find((item) => item.assetId === id)
    const data = folders.safeParse(selected?.downloadFolders)
    const files = data.success ? data.data.default.downloadFiletypeCategories.zip.downloads : []
    const zip = files.find(({ attribute }) => attribute === '1K-PNG')
    if (!zip) throw Error('Missing ambientCG 1K-PNG archive for ' + id + '.')
    const read = archive(await download(context, zip.downloadLink))
    return {
      files: brief.outputs.map(({ class: kind }) => ({
        class: kind,
        name: id + '.' + kind + '.png',
        bytes: read(kind),
      })),
      provenance: {
        provider: 'ambientCG',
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
