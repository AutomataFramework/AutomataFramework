import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { decodePng, glbPictures } from '@automataframework/art'
import { checkPixelArt } from '@automataframework/art/pixels'
import {
  coreKinds,
  referenceGraph,
  type AssetSettings,
  type PixelArtSettings,
  type Problem,
  type Json,
} from '@automataframework/core'
import { assetReader } from '../check-models/read-model.ts'
import type { Project } from '../export/read-project.ts'
import type { ExportTarget } from '../lib/tool-module.ts'
import { local, readSettings, request, settingsKey } from '../lib/asset-settings.ts'
import { budgetProblems, measureModel } from './budgets.ts'

function bones(map: NonNullable<AssetSettings['boneMap']>, joints: Set<string>, parts: Record<string, string>) {
  const optional = new Set(['chest', 'neck', 'leftShoulder', 'rightShoulder', 'leftToes', 'rightToes'])
  const issues: string[] = []
  const used = new Set<string>()
  for (const part of new Set([...Object.keys(parts), ...Object.keys(map)])) {
    const joint = map[part]
    if (!Object.hasOwn(parts, part)) issues.push(part + ' is not a body part.')
    else if (!joint && !optional.has(part)) issues.push(part + ' is missing.')
    else if (joint && !joints.has(joint)) issues.push(part + ' names unknown joint ' + joint + '.')
    else if (joint && used.has(joint)) issues.push(part + ' uses ' + joint + ' twice.')
    if (joint) used.add(joint)
  }
  return issues
}

function textureBytes(bytes: Buffer) {
  if (bytes.length >= 24 && bytes.toString('hex', 0, 8) === '89504e470d0a1a0a')
    return 4 * bytes.readUInt32BE(16) * bytes.readUInt32BE(20)
  if (bytes.length >= 28 && bytes.toString('hex', 0, 12) === 'ab4b5458203230bb0d0a1a0a')
    return 4 * bytes.readUInt32LE(20) * bytes.readUInt32LE(24)
  if (bytes.toString('ascii', 8, 12) === 'WEBP') {
    const chunk = bytes.toString('ascii', 12, 16)
    if (chunk === 'VP8X' && bytes.length >= 30) return 4 * (1 + bytes.readUIntLE(24, 3)) * (1 + bytes.readUIntLE(27, 3))
    if (chunk === 'VP8 ' && bytes.length >= 30)
      return 4 * (bytes.readUInt16LE(26) & 16383) * (bytes.readUInt16LE(28) & 16383)
    if (chunk === 'VP8L' && bytes.length >= 25) {
      const dimensions = bytes.readUInt32LE(21)
      return 4 * (1 + (dimensions & 16383)) * (1 + ((dimensions >>> 14) & 16383))
    }
  }
  if (bytes[0] === 255 && bytes[1] === 216) {
    for (let i = 2; i + 9 < bytes.length && bytes[i] === 255; i += 2 + bytes.readUInt16BE(i + 2)) {
      if ([192, 193, 194].includes(bytes[i + 1]!)) return 4 * bytes.readUInt16BE(i + 5) * bytes.readUInt16BE(i + 7)
    }
  }
  return 0
}

function drawsPixels({ files, kinds }: Project) {
  const values = [...files.values()].filter(
    (value): value is Record<string, Json> => !!value && typeof value === 'object' && !Array.isArray(value),
  )
  const pixelArt = values.some((value) => value['kind'] === 'theme' && value['pixelArt'] === true)
  const nearest = values.some((value) => value['kind'] === 'look3D' && value['textureFilter'] === 'nearest')
  const images = new Set<string>()
  if (pixelArt || nearest)
    for (const edge of referenceGraph(files, kinds).edges) {
      if (edge.kind !== 'image') continue
      const owner = files.get(edge.file) as { kind: string }
      if (
        (pixelArt && ['scene2D', 'clip2D', 'tilemap2D'].includes(owner.kind)) ||
        (nearest && owner.kind === 'material3D')
      )
        images.add(edge.id)
    }
  return { images, nearest }
}

export async function assetProblems(
  root: string,
  project: Project,
  targets: readonly Pick<ExportTarget, 'id' | 'limits'>[],
) {
  const manifest = coreKinds.manifest.schema.safeParse(project.files.get('automata.json')).data
  if (!manifest) return []
  const { images, nearest } = drawsPixels(project)
  const problems: Problem[] = []
  const rows = [...manifest.assets]
  let models: string
  try {
    models = local(root, 'models')
  } catch {
    return [
      {
        file: 'public/models',
        line: 1,
        message: 'Cannot read the model folder.',
        fix: 'Keep the models inside the project without symbolic links.',
      },
    ]
  }
  if (existsSync(models))
    for (const entry of readdirSync(models, { withFileTypes: true })) {
      if (!entry.isDirectory() || rows.some((row) => row.id === entry.name)) continue
      const path = 'models/' + entry.name + '/model.glb'
      rows.push({ id: entry.name, kind: 'model3D', path })
    }
  const reader = rows.some((row) => row.kind === 'model3D') ? await assetReader(root) : undefined
  let total = 0
  for (const { id, kind, path, uid } of rows) {
    const file = 'public/' + path
    function issue(message: string, fix: string) {
      problems.push({ file, line: 1, message, fix })
    }
    try {
      const settings = readSettings(root, id)
      if (settings && (!settings.uid || (uid && settings.uid !== uid)))
        issue(settingsKey(id) + ' needs the asset uid.', 'Run automata check --write.')
      const filename = local(root, path)
      if (!existsSync(filename)) continue
      const bytes = readFileSync(filename)
      total += bytes.length
      const usage = { triangles: 0, splats: 0, geometry: 0, texture: 0, bytes: bytes.length }
      function picture(
        data: Buffer,
        label: string,
        mark: PixelArtSettings | undefined,
        required: boolean,
        mimeType?: string,
      ) {
        usage.texture += textureBytes(data)
        if (!mark && !required) return
        const fix = 'Run automata asset prepare ' + path + ' or set pixelArt in ' + settingsKey(id) + '.'
        if (!mark) issue(label + ' is drawn as pixel art and has no settings.', fix)
        if (mimeType && mimeType !== 'image/png') {
          const format = mimeType === 'image/webp' ? 'WebP' : mimeType.replace(/^image\//, '').toUpperCase()
          issue(label + ' is a ' + format + '.', 'Use an embedded PNG for pixel art.')
          return
        }
        if (data.toString('hex', 0, 8) !== '89504e470d0a1a0a') {
          issue(label + ' needs exact colours.', 'Use an embedded or standalone PNG.')
          return
        }
        for (const problem of checkPixelArt(decodePng(data), request(root, mark)))
          issue(label + ' ' + problem.message, problem.fix)
      }
      if (kind === 'image') {
        const legacy = path.replace(/\.png$/i, '.art.json')
        picture(
          bytes,
          path,
          settings?.pixelArt,
          images.has(id) && !(legacy !== path && existsSync(local(root, legacy))),
        )
      }
      if (kind === 'model3D') {
        const glb = glbPictures(bytes)
        Object.assign(usage, measureModel(glb.model))
        for (const image of glb.images) {
          const entry = settings?.images?.[image.name ?? ''] ?? settings?.images?.[image.index]
          picture(
            Buffer.from(image.bytes.buffer, image.bytes.byteOffset, image.bytes.length),
            path + ' image ' + (image.name ?? image.index),
            entry?.pixelArt ?? settings?.pixelArt,
            nearest || image.nearest,
            image.mimeType,
          )
        }
        if (settings?.boneMap && reader?.humanJoints3D)
          for (const message of bones(settings.boneMap, glb.joints, reader.humanJoints3D))
            issue(id + ' boneMap.' + message, 'Map each required body part to a different joint in the skin.')
        const baked = path.replace(/\.glb$/i, '.splat.glb')
        if (
          baked !== path &&
          !path.endsWith('.splat.glb') &&
          !rows.some((row) => row.path === baked) &&
          existsSync(local(root, baked))
        ) {
          const data = readFileSync(local(root, baked))
          const bakedUsage = measureModel(glbPictures(data).model)
          usage.splats += bakedUsage.splats
          usage.geometry += bakedUsage.geometry
          total += data.length
        }
      }
      problems.push(...budgetProblems(file, id, usage, settings, targets))
    } catch (error) {
      issue(
        id + ' cannot be checked. ' + (error instanceof Error && !('code' in error) ? error.message : ''),
        'Check the local asset and ' + settingsKey(id) + '.',
      )
    }
  }
  for (const target of targets) {
    const limit = target.limits.totalMegabytes
    if (limit !== undefined && total > limit * 1_000_000)
      problems.push({
        file: 'public/automata.json',
        line: 1,
        message:
          'Assets ' +
          rows.map((row) => row.id).join(', ') +
          ' use ' +
          total +
          ' bytes. The limit is ' +
          limit * 1_000_000 +
          ' (target ' +
          target.id +
          ').',
        fix: 'Compress or remove assets before exporting.',
      })
  }
  return problems
}
