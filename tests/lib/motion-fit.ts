import { readFileSync } from 'node:fs'
import { readContent, type Result, cosine, sine, multiplyQuaternions } from '@automataframework/core'
import {
  bindClip,
  boneNames,
  clipLayer,
  compose,
  poseFigure,
  readClips,
  readGlb,
  type Rig,
} from '@automataframework/3d/scene'
import { appearance, outfit } from '../../packages/characters/src/author.ts'
import { frames } from '../../packages/cloth/tests/motion-log.ts'

function checked<Value>(result: Result<Value, { message: string }>) {
  if (!result.ok) throw Error(result.problems[0]!.message)
  return result.value
}

export function motionRecipe(id: string) {
  const source = id === 'watchman' ? id : 'keeper'
  const path = new URL('../../packages/examples-3d/figure/public/content/' + source + '.json', import.meta.url)
  const recipe = appearance(JSON.parse(readFileSync(path, 'utf8')))
  const separates = new URL('../../packages/characters/tests/fixtures/outfits/separates.json', import.meta.url)
  const { garments } = checked(
    readContent(outfit, JSON.parse(readFileSync(separates, 'utf8')), { file: 'separates.json' }),
  )
  if (id === 'hat' || id === 'skirt')
    recipe.outfit = [
      ...recipe.outfit.filter((item) => (id === 'hat' ? item.slot === 'coat' : item.id === 'knit')),
      ...garments.filter((item) => item.slot === id),
    ]
  if (id === 'straight') Object.assign(recipe.hair, { wave: 0, flick: 0, sweep: 0, shag: 0 })
  return recipe
}

const rotation = (angle: number) => ({ x: 0, y: sine(angle / 2), z: 0, w: cosine(angle / 2) })
export function motionPose(rig: Rig, base: string) {
  const clips = new Map(
    ['walk', 'run'].map((name) => {
      const path = new URL('../../packages/base-figures/clips/' + base + '/' + name + '.glb', import.meta.url)
      const model = checked(readGlb(name, readFileSync(path)))
      const raw = checked(readClips(model, name))[0]!
      return [name, checked(bindClip(raw, rig, model, name, boneNames('own')))]
    }),
  )
  return ({ speed, yaw, neck, x, z }: ReturnType<typeof frames>[number], ticks: number) => {
    const pose: number[] = []
    const clip = speed === 6 ? 'run' : 'walk'
    poseFigure(
      rig,
      [
        clipLayer(clips, speed ? [{ clip, ticks, weight: 1, speed: 1, loop: true }] : []),
        (local) => {
          if (!neck) return
          const at = rig.joints.findIndex((joint) => joint.name === 'neck_01') * 4
          const q = local.rotations
          const next = multiplyQuaternions({ x: q[at]!, y: q[at + 1]!, z: q[at + 2]!, w: q[at + 3]! }, rotation(neck))
          q.splice(at, 4, next.x, next.y, next.z, next.w)
        },
      ],
      compose({ x, y: 0, z }, rotation(yaw)),
      pose,
    )
    return pose
  }
}
