import type { Result } from '@automataframework/core'
import type { Model3D } from './model.ts'
import { signedByte, unsignedByte, signedShort, unsignedShort, float32 } from '../glb/constants.ts'

export type RawClip3D = {
  name: string
  channels: {
    node: number
    path: 'translation' | 'rotation' | 'scale'
    times: Float32Array
    values: Float32Array
    step: boolean
  }[]
}
export function readClips3D(
  { source, accessor }: Pick<Model3D, 'source' | 'accessor'>,
  file: string,
): Result<RawClip3D[]> {
  const clips: RawClip3D[] = []
  for (const [clipIndex, animation] of source.animations.entries()) {
    const name = typeof animation.name === 'string' && animation.name ? animation.name : 'clip ' + (clipIndex + 1)
    const fail = (reason: string, fix = 'Export the clip with sampled keys.'): Result<RawClip3D[]> => ({
      ok: false,
      problems: [{ file, line: 1, message: file + ' clip ' + name + ' ' + reason + '.', fix }],
    })
    if (!animation.channels.length) return fail('has no keys')
    const channels: RawClip3D['channels'] = []
    for (const {
      target: { node, path },
      sampler,
    } of animation.channels) {
      const { input, output, interpolation = 'LINEAR' } = animation.samplers[sampler]!
      if (interpolation !== 'LINEAR' && interpolation !== 'STEP')
        return fail('uses unsupported ' + String(interpolation) + ' interpolation')
      if (node === undefined || (path !== 'rotation' && path !== 'scale' && path !== 'translation'))
        return fail('has an unsupported ' + path + ' channel', 'Export only joint translations, rotations and scales.')
      const keys = source.accessors[input]!,
        data = source.accessors[output]!
      if (
        keys.type !== 'SCALAR' ||
        keys.componentType !== float32 ||
        data.type !== (path === 'rotation' ? 'VEC4' : 'VEC3') ||
        keys.count !== data.count ||
        (data.componentType !== float32 &&
          !(
            path === 'rotation' &&
            data.normalized &&
            [signedByte, unsignedByte, signedShort, unsignedShort].includes(data.componentType)
          ))
      )
        return fail('has invalid key data')
      const times = new Float32Array(accessor(input))
      if (times.some((time, index) => time < 0 || (index > 0 && time <= times[index - 1]!)))
        return fail('has key times out of order', 'Start at or after zero and give each key a later time.')
      channels.push({ node, path, times, values: new Float32Array(accessor(output)), step: interpolation === 'STEP' })
    }
    clips.push({ name, channels })
  }
  return { ok: true, value: clips }
}
