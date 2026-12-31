import { expect, test } from 'bun:test'
import { vec4 } from 'three/tsl'
import { StorageBufferAttribute } from 'three/webgpu'
import type { ShaderFile } from '@automataframework/core'
import type { RenderOwner, ShaderSource } from '@automataframework/core/render'
import { completeChoice, completeState, makeProgram } from '../../../../core/src/render/programs/program.ts'
import type { PassSettings } from '../../../src/appearance/types.ts'
import { prepareFog, type FogView } from '../../../src/fog/node.ts'
import { instanceShader } from '../../../src/material-draw/fields.ts'
import { cutoutCard } from '../../../src/shaders/figure-surface/cards.ts'
import { withSurface } from '../../../src/shaders/figure-surface/overlays.ts'
import { mesh, sprite } from '../../../src/shaders/forward/retro.ts'
import { withSheet } from '../../../src/shaders/shared/cloth.ts'
import { withSteps } from '../../../src/shaders/shared/deform/point.ts'
import { maskPoint } from '../../../src/shaders/shared/mask.ts'
import type { Cards } from '../../../src/sprites/batch.ts'
import { spriteShader, spriteShaders } from '../../../src/sprites/shader.ts'

function unexpected(): never {
  throw Error('Unexpected binding')
}

test('cached figure and sprite shaders accept a second shading mode linked after wrapping', async () => {
  const owner = { gpu: { api: 'webgl2' }, programs: { add() {} } } as unknown as RenderOwner
  const fog = prepareFog(owner, { volumetricFog: 'froxel' } as PassSettings, {} as FogView)!.binding
  const surface = withSurface(mesh, { splat: false, atlas: false, paint: [0], wear: [], covered: false })
  const deformed = withSteps(surface, [], 'pose')
  const card = cutoutCard(deformed)
  const masked = maskPoint(card, 'clip')
  const sheet = withSheet(masked, { slot: 0, attribute: new StorageBufferAttribute(1, 4) })
  const fogged = fog.shader(sheet)

  const file: ShaderFile = { kind: 'shader', format: 1, id: 'ink', source: 'ink', use: 'material', fields: [] }
  const ink: ShaderSource = {
    name: 'ink',
    features: [],
    parameters: [],
    inputs: [{ name: 'opacity', type: 'f32' }],
    build: () => ({ colour: vec4(1) }),
  }
  spriteShaders.set(owner.programs, { files: new Map([[file.id, file]]), sources: [ink], programs: new Map() })
  const cards = { items: [{ sprite: { shader: file.id } }] } as Cards
  const painted = () => spriteShader(owner, cards, sprite, {}, unexpected)
  const variant = painted()
  const instanced = instanceShader(file, surface).shader
  const wrappers = [surface, deformed, card, masked, sheet, fogged, variant, instanced]
  for (const source of wrappers) {
    expect(source.features).toContain('RETRO')
    expect(source.features).not.toContain('PHYSICAL')
  }

  await import('../../../src/shaders/forward/physical.ts')
  expect(fog.shader(sheet)).toBe(fogged)
  expect(painted()).toBe(variant)
  for (const source of wrappers) {
    const choice = completeChoice(source, { features: ['PHYSICAL'] })
    const program = makeProgram(source, choice, completeState(), unexpected, source.name)
    expect(program.inputs.has('draw'), source.name).toBe(true)
    expect(source.inputs).toContainEqual(expect.objectContaining({ name: 'draw', mode: 'PHYSICAL' }))
    program.material.dispose()
  }
  expect(fogged.inputs.map(({ name }) => name)).toContainValues(['surfacePoints', 'overlayRows', 'pointData'])
  expect(variant.inputs.map(({ name }) => name)).toContain('ink_opacity')
})
