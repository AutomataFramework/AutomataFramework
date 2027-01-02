import { expect, test } from 'bun:test'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { targetSet, shaderInput, type RenderOwner } from '@automataframework/core/render'
import { makeTexture } from '../../../core/src/render/pictures/textures.ts'
import { cloudNoise } from '../../src/clouds/noise.ts'
import { cloudLayer } from '../../src/clouds/layer.ts'
import { scatteringSky, skyNodes } from '../../src/sky/sky-node.ts'
import { computeEnabled } from '../../src/render-graph/building.ts'
import { frame } from '../features/render-graph/frame.ts'

const input = () => ({ scattering: undefined, sun: { x: 0, y: 1, z: 0, power: 1, colour: [1, 1, 1] } })
const read = (name: string) => shaderInput({ name, type: 'texture' }).node
test('the tiling cloud noise has the same bytes in Node and Bun', () => {
  const node = execFileSync('node', [
    '--input-type=module',
    '-e',
    "import {cloudNoise} from './packages/3d/src/clouds/noise.ts';process.stdout.write(cloudNoise())",
  ])
  expect(Buffer.from(cloudNoise()).equals(node)).toBe(true)
  expect(createHash('sha256').update(node).digest('hex')).toBe(
    'd8fe0584eda9eb77fe650be88161a73f9cba217df39609ac6d04f2dd0920a235',
  )
})
for (const api of ['webgpu', 'webgl2'])
  test(api + ' folds the layer into the sky and releases the atmosphere after resize', () => {
    function exercise(mode: 'off' | 'layer' | 'volume') {
      const held = new Set<string>()
      const texture: RenderOwner['texture'] = (name, description) => {
        held.add(name)
        return makeTexture(name, description, () => held.delete(name))
      }
      const targets = targetSet(texture, () => 0)
      targets.resize(320, 180)
      const owner = { texture, targets, gpu: { api }, globalUniforms: { node: () => {} } } as unknown as RenderOwner
      const cube = texture('sky', { width: 64, height: 64, shape: 'cube', format: 'rgba8unorm', use: ['read'] })
      const clouds = mode === 'off' ? undefined : cloudLayer(owner, mode)
      const [group, projection] = skyNodes(owner, scatteringSky(cube, false, ['owner'], input, clouds))
      const enabled: (() => boolean)[] = []
      let passes = 0,
        disposed = 0
      const outputs = group!.build({
        owner,
        read,
        previous: read,
        scene: () => ({}),
        compute(step) {
          enabled.push(computeEnabled.get(step) ?? (() => true))
          passes++
          step.addEventListener('dispose', () => disposed++)
        },
      })
      for (const [width, height] of [
        [320, 180],
        [180, 320],
      ] as const) {
        targets.resize(width, height)
        const view = frame(width, height)
        group!.when!(view)
        group!.update!(view)
        if (clouds?.step) {
          expect(clouds.step.count).toBe((width * height) / 16)
          expect(group!.when!(view)).toBe(false)
          expect(projection!.when!(view)).toBe(false)
          view.camera.position3D.x += 1
          expect(group!.when!(view)).toBe(true)
          expect(projection!.when!(view)).toBe(true)
          expect(enabled.map((run) => run())).toEqual([false, false, true, true])
        }
      }
      group!.destroy!()
      expect(disposed).toBe(passes)
      cube.destroy()
      targets.destroy()
      expect(held.size).toBe(0)
      return passes + Object.keys(outputs).length
    }
    const baseline = exercise('off')
    expect(exercise('layer')).toBe(baseline)
    expect(exercise('volume')).toBe(baseline + Number(api === 'webgpu'))
  })
