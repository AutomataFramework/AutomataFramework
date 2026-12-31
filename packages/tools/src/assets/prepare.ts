import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { glbPictures, preparePixelPng } from '@automataframework/art'
import {
  assetDigest,
  coreKinds,
  newUid,
  writeContent,
  type AssetSettings,
  type PixelArtSettings,
} from '@automataframework/core'
import { z } from 'zod'
import type { Command } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'
import { assetSettings, local, readSettings, request, settingsKey } from '../lib/asset-settings.ts'

const pixelArt = (source: Uint8Array, origin: PixelArtSettings['origin'] = 'unknown'): PixelArtSettings => ({
  origin,
  rawSha256: assetDigest(source),
  maxColours: 256,
})
export async function prepareListed(root: string, path: string, origin?: PixelArtSettings['origin']) {
  const file = local(root, 'automata.json')
  const manifest = JSON.parse(readFileSync(file, 'utf8'))
  const game = coreKinds.manifest.schema.parse(manifest)
  const row = game.assets.find((asset) => asset.path === path)
  if (!row || !['image', 'model3D'].includes(row.kind))
    throw Error('List ' + path + ' in the assets of automata.json first.')
  const { id } = row
  const existing = readSettings(root, id)
  if (row.uid && existing?.uid && row.uid !== existing.uid)
    throw Error('Restore the asset uid with automata check --write.')
  const uid =
    row.uid ??
    existing?.uid ??
    newUid(new Set([...game.content, ...game.assets].flatMap((item) => item.uid ?? [])), row.kind, id)
  const input = local(root, path)
  const source = readFileSync(input)
  const settings: AssetSettings = existing ?? { format: 1, id, kind: 'assetSettings', uid, sha256: assetDigest(source) }
  let output: Uint8Array = source
  if (row.kind === 'image') {
    if (!existing) settings.pixelArt = pixelArt(source, origin)
    if (!settings.pixelArt) throw Error('Set pixelArt in ' + settingsKey(id) + '.')
    output = await preparePixelPng(source, request(root, settings.pixelArt))
  } else {
    const glb = glbPictures(source)
    const nearest = game.content.some(
      (entry) =>
        entry.kind === 'look3D' &&
        JSON.parse(readFileSync(local(root, entry.path), 'utf8')).textureFilter === 'nearest',
    )
    const changed = new Map<number, Uint8Array>()
    const entries: NonNullable<AssetSettings['images']> = {}
    await Promise.all(
      glb.images.map(async (image) => {
        const key = String(image.index)
        const required = nearest || image.nearest
        if (!existing && required) entries[key] = { pixelArt: pixelArt(image.bytes) }
        const mark =
          (settings.images?.[image.name ?? ''] ?? settings.images?.[key] ?? entries[key])?.pixelArt ?? settings.pixelArt
        if (!mark) {
          if (required) throw Error('Set images.' + key + '.pixelArt in ' + settingsKey(id) + '.')
          return
        }
        if (image.mimeType !== 'image/png')
          throw Error('Replace ' + image.mimeType + ' image ' + key + ' with a PNG for pixel art.')
        const png = await preparePixelPng(image.bytes, request(root, mark))
        if (png !== image.bytes) changed.set(image.index, png)
      }),
    )
    if (!existing && Object.keys(entries).length) settings.images = entries
    output = glb.replace(changed)
  }
  if (!existing) {
    const meta = local(root, settingsKey(id))
    mkdirSync(dirname(meta), { recursive: true })
    writeFileSync(meta, writeContent(assetSettings, settings), { flag: 'wx' })
  }
  if (output !== source) writeFileSync(input, output)
  Object.assign(manifest.assets[game.assets.indexOf(row)], { uid, sha256: assetDigest(output), bytes: output.length })
  writeFileSync(file, writeContent(coreKinds.manifest, manifest))
  return path
}

/** A 2D project needs no model builder. Preserve the installed intake command and its options. */
export function prepareCommand(root: string, intake?: Command): Command | undefined {
  if (!existsSync(join(root, 'public/automata.json'))) return
  if (!intake) {
    try {
      const manifest = coreKinds.manifest.schema.safeParse(
        JSON.parse(readFileSync(local(root, 'automata.json'), 'utf8')),
      )
      if (!manifest.data?.assets.some((row) => row.kind === 'image' || row.kind === 'model3D')) return
    } catch {
      // A broken manifest must not prevent the check command from loading.
      return
    }
  }
  return {
    name: 'asset prepare',
    tool: 'asset_prepare',
    summary: intake?.summary ?? 'Prepare a listed pixel picture or model.',
    input: (intake?.input.partial() ?? z.object({})).extend({ file: z.string().min(1) }),
    async run(values: { file: string }, io) {
      if (intake && values.file.startsWith('intake/')) {
        const parsed = intake.input.safeParse(values)
        if (!parsed.success)
          return fail([{ file: values.file, line: 1, message: parsed.error.message, fix: 'Check the intake options.' }])
        return intake.run(parsed.data as never, io)
      }
      try {
        const path = await prepareListed(io.cwd, values.file.replace(/^public\//, ''))
        io.say('Prepared ' + path + '.')
        return ok([path])
      } catch (error) {
        return fail([
          {
            file: values.file,
            line: 1,
            message: error instanceof Error && !('code' in error) ? error.message : 'Cannot prepare this picture.',
            fix: 'Check the local PNG or GLB and its asset settings.',
          },
        ])
      }
    },
  }
}
