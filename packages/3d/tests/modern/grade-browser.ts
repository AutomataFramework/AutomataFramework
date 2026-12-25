import { grade, type GradeSettings } from '@automataframework/core/render'
import { gradeData3D } from '@automataframework/3d'
import { withOwner, drawScreen } from '../../../core/tests/lib/shader-fixture.ts'
import { recordPageExtensions } from '../../../../tests/lib/three-extensions.ts'
export function grades(gpu: boolean, physical: boolean, controls: GradeSettings[]) {
  recordPageExtensions()
  return withOwner(gpu ? 'webgpu' : 'webgl2', async (owner) => {
    const size = { width: 9, height: 9 }
    const picture = owner.texture('patch', { ...size, format: 'rgba8unorm', filter: 'linear', use: ['read'] })
    const input = new Uint8Array(324)
    for (let i = 0; i < input.length; i += 4) input.set(i === 160 ? [40, 28, 20, 255] : [25, 18, 12, 255], i)
    picture.write(input)
    const frames: number[][] = []
    for (const settings of controls) {
      const film = new Float32Array(20)
      gradeData3D({ sharpness: 0, ...settings }, {}, film)
      if (!physical) film[16] = -1
      // oxlint-disable-next-line no-await-in-loop -- reuse one render owner
      const pixels = await drawScreen(owner, grade, size, {
        inputs: { picture, film },
        choice: { features: ['SHARPEN'] },
      })
      frames.push([...pixels])
    }
    return frames
  })
}
