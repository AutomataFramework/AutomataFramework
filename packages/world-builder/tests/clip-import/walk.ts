import { automataBase } from '../../../base-figures/src/index.ts'
import { memoryFolder, type Result } from '@automataframework/core'
import { clipImport } from '../../src/clip-import/command.ts'

const leg = (side: string, x: number) => `JOINT ${side}Thigh {
 OFFSET ${x} -3 0
 CHANNELS 1 Xrotation
 JOINT ${side}Shin {
 OFFSET 0 -43 0
 CHANNELS 1 Xrotation
 JOINT ${side}Foot {
 OFFSET 0 -44 0
 CHANNELS 1 Xrotation
 End Site { OFFSET 0 -10 0 }
 }
 }
}`

// The stance leg sweeps back while the other knee bends and swings through.
function stride(frame: number) {
  const phase = frame % 32
  const swing = phase < 16 ? 0 : Math.min(phase - 16, 32 - phase) * 5
  const thigh = (phase < 16 ? phase - 8 : 24 - phase) - swing / 2
  return [thigh, swing, -thigh - swing]
}

export const walk = `HIERARCHY
ROOT Hips {
 OFFSET 0 100 0
 CHANNELS 6 Zposition Xposition Yposition Zrotation Xrotation Yrotation
 ${leg('Left', 9)}
 ${leg('Right', -9)}
}
MOTION
Frames: 33
Frame Time: 0.016666666666666666
${Array.from({ length: 33 }, (_, frame) => {
  const bob = Math.min(frame % 8, 8 - (frame % 8)) / 4
  return [frame * 2, bob, 100 + bob, 0, 0, bob, ...stride(frame), ...stride(frame + 16)].join(' ')
}).join('\n')}
`
export const sourceMap = {
  hips: 'Hips',
  leftUpperLeg: 'LeftThigh',
  leftLowerLeg: 'LeftShin',
  leftFoot: 'LeftFoot',
  rightUpperLeg: 'RightThigh',
  rightLowerLeg: 'RightShin',
  rightFoot: 'RightFoot',
}
export const credit = {
  dataset: 'Test walk',
  licence: 'CC-BY-4.0',
  licenceUrl: 'https://creativecommons.org/licenses/by/4.0/',
  url: 'https://example.org/walk',
  line: 'Test walk, 2026',
  changes: 'Cut one stride and fitted it to the figure.',
} as const
export const args = {
  file: 'walk.bvh',
  id: 'walk',
  template: automataBase[0].id,
  map: 'map.json',
  frames: '1:33',
  loop: true,
  root: 'inPlace',
  credit: 'credit.json',
} as const
export const output = 'public/models/clips/walk.glb'
export const json = (value: unknown) => new TextEncoder().encode(JSON.stringify(value))

export function project(model: Uint8Array, template: string = args.template) {
  const figure = { format: 2, id: template, kind: 'figure3D', model: 'body', clips: [] }
  const manifest = {
    format: 2,
    id: 'yard',
    name: 'Yard',
    size: [640, 360],
    languages: ['en'],
    start: 'play',
    content: [{ id: template, kind: 'figure3D', path: 'figure.json' }],
    assets: [{ id: 'body', kind: 'model3D', path: 'body.glb' }],
  }
  return {
    [args.file]: new TextEncoder().encode(walk),
    [args.map]: json(sourceMap),
    [args.credit]: json(credit),
    'public/automata.json': json(manifest),
    'public/figure.json': json(figure),
    'public/body.glb': model,
  }
}
export function checked<Value>(result: Result<Value>) {
  if (!result.ok) throw Error(JSON.stringify(result.problems))
  return result.value
}
export async function bakeWalk(model: Uint8Array, template: string = args.template) {
  const files = memoryFolder(project(model, template))
  checked(await clipImport.run({ ...args, template }, { files, say() {} }))
  return files
}
