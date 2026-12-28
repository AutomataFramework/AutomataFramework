import { hash } from 'node:crypto'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { automataBase } from '../packages/base-figures/src/index.ts'
import { cosine, firstUid, sine, writeContent } from '../packages/core/src/index.ts'
import { boneNames, figureKinds, humanJoints, readGlb, readRig } from '../packages/3d/src/scene.ts'
import { readBvh, type BvhMotion } from '../packages/world-builder/src/clip-import/bvh.ts'
import { fitClip, type ClipImport } from '../packages/world-builder/src/clip-import/fit.ts'
import { writeClip } from '../packages/world-builder/src/clip-import/write.ts'
import { posedMeshes } from './base-figure/skin.ts'
import { fitStride } from './base-figure/stride.ts'

const base = join(import.meta.dirname, '../packages/base-figures')
const folder = join(base, 'clips')
const credit = {
  dataset: '100STYLE Dataset',
  licence: 'CC-BY-4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  line: 'The 100STYLE Dataset - Ian Mason, Sebastian Starke and Taku Komura',
  url: 'https://www.ianxmason.com/100style/',
  changes: 'Trimmed Neutral takes, aligned heading, fitted to base figures and looped in place.',
} as const
type Cut = { id: string; file: string; sha256: string; first: number; last: number; headingDegrees: number }
type Collection = { frameCuts: string; sourceMap: ClipImport['sourceMap']; clips: Cut[] }
const collection: Collection = JSON.parse(readFileSync(join(folder, 'sources/100style.json'), 'utf8'))

function capture(directory: string, cut: Cut) {
  const source = readFileSync(join(directory, cut.file))
  if (hash('sha256', source) !== cut.sha256) throw Error('Unexpected SHA-256 for ' + cut.file)
  const result = readBvh(cut.file, source.toString('utf8'))
  if (!result.ok) throw Error(result.problems[0]!.message)
  return { cut, source, motion: faceForward(result.value, cut) }
}

function faceForward(motion: BvhMotion, { first, last, headingDegrees }: Cut) {
  const root = motion.joints[0]!
  if (root.channels.slice(0, 4).join() !== 'Xposition,Yposition,Zposition,Yrotation')
    throw Error('Expected the 100STYLE root channels.')
  const angle = headingDegrees * (Math.PI / 180)
  const headingCosine = cosine(angle)
  const headingSine = sine(angle)
  const width = motion.values.length / motion.frames
  const { values } = motion
  for (let frame = first - 1; frame < last; frame++) {
    const start = frame * width
    const x = values[start]!
    const z = values[start + 2]!
    values[start] = x * headingCosine - z * headingSine
    values[start + 2] = x * headingSine + z * headingCosine
    values[start + 3] = values[start + 3]! - headingDegrees
  }
  // The BVH text rounds the 60 Hz sample interval to 0.016667 seconds.
  return { ...motion, frameSeconds: 1 / 60 }
}

function target({ id, asset }: (typeof automataBase)[number]) {
  const model = readFileSync(join(base, asset.path))
  const glb = readGlb(asset.path, model)
  if (!glb.ok) throw Error(glb.problems[0]!.message)
  const rig = readRig(glb.value, asset.path, boneNames('own'))
  if (!rig.ok) throw Error(rig.problems[0]!.message)
  return { template: id, model, meshes: posedMeshes(glb.value, rig.value), rig: rig.value, map: humanJoints }
}

function save(path: string, bytes: string | Uint8Array) {
  const file = join(folder, path)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, bytes)
}

function content(path: string, kind: keyof typeof figureKinds, id: string, fields: object) {
  const file = { ...fields, kind, id, uid: firstUid(kind, id) }
  const definition = figureKinds[kind]
  definition.schema.parse(file)
  save(path, writeContent(definition, file))
}

function blend(id: string, gaits: string[]) {
  const points = gaits.map((clip) => ({ id: clip, clip, x: clip === 'idle' ? 0 : clip === 'walk' ? 1 : 1.7 }))
  content('content/' + id + '.json', 'animation3D', id, {
    format: 1,
    parameters: { speed: 'number' },
    blendSpaces: [{ id: 'gait', x: 'speed', points, sync: true }],
    layers: [
      { id: 'body', start: 'move', states: [{ id: 'move', clip: 'gait', speedFrom: 'speed' }], transitions: [] },
    ],
  })
}

function ledgerRow(path: string, glb: Uint8Array) {
  const { dataset, licence, licenceUrl, url, changes } = credit
  const fields = [path, glb.length, hash('sha256', glb), dataset, licence, licenceUrl, url, changes, '2026-12-27']
  return '| ' + fields.join(' | ') + ' |'
}

function importClips(directory: string) {
  const rows = readFileSync(join(directory, 'Frame_Cuts.csv'), 'utf8').split(/\r?\n/)
  if (!rows.includes(collection.frameCuts)) throw Error('Unexpected Neutral row in Frame_Cuts.csv.')
  const takes = collection.clips.map((cut) => capture(directory, cut))
  const ledger = [
    '# Fitted 100STYLE clips',
    '',
    'See [reproduction and verification](../SOURCE.md#100style-dataset) and [credit](NOTICE.md).',
    '',
    '| path | bytes | sha256 | dataset | licence | licenceUrl | source | changes | verified |',
    '| --- | ---: | --- | --- | --- | --- | --- | --- | --- |',
  ]
  for (const baseFigure of automataBase) {
    const destination = target(baseFigure)
    for (const { cut, source, motion } of takes) {
      const options: ClipImport = {
        id: cut.id,
        sourceMap: collection.sourceMap,
        frames: [cut.first, cut.last],
        loop: true,
        root: 'inPlace',
        credit,
      }
      const fitted = fitClip(motion, destination, options)
      fitStride(fitted, destination.meshes)
      const { glb, clip } = writeClip(fitted, { ...options, ...destination, source })
      const path = destination.template + '/' + cut.id + '.glb'
      save(path, glb)
      if (baseFigure === automataBase[0]) content('content/' + clip.id + '.json', 'clip3D', clip.id, clip)
      ledger.push(ledgerRow(path, glb))
    }
    const clips = ['walk', 'run'].map((id) => ({ id, name: id, clip: id, model: id + '-motion' }))
    content(baseFigure.id + '/stride.json', 'figure3D', baseFigure.id, { format: 2, model: baseFigure.asset.id, clips })
  }
  blend('locomotion', ['idle', 'walk', 'run'])
  blend('stride', ['walk', 'run'])
  save(
    'LICENSES/CC-BY-4.0.txt',
    readFileSync(join(base, '../tools/licences/CC-BY-4.0.md'), 'utf8').replaceAll('\r\n', '\n'),
  )
  save('SOURCE.md', ledger.join('\n') + '\n')
}

const directory = process.argv[2]
if (!directory) throw Error('Usage: node scripts/import-clips.ts <unpacked 100STYLE folder>')
importClips(directory)
