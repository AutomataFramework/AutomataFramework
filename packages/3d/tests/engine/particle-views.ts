import { assetDigest, createSimulationHost, type Emitter } from '@automataframework/core'
import { targetSet } from '@automataframework/core/render'
import { withOwner } from '../../../core/tests/lib/shader-fixture.ts'
import { projection } from '../../src/cameras/camera.ts'
import { drawing3D } from '../../src/draw/draw.ts'
import { batchStore3D } from '../../src/geometry/batches.ts'
import { definitionOf, plainLook } from '../../src/look-definition/definition.ts'
import { drawParticles } from '../../src/particles/draw.ts'
import { graphView } from '../../src/stage/frame/view.ts'
import { selectLook3D } from '../../src/stage/pipeline-select/select.ts'
import { manifest } from '../lib/blockout/game.ts'
import { fixtureRenderer } from '../lib/renderer.ts'
import clay from '../../../../docs/examples/blue-clay.json' with { type: 'json' }

export const particleViews = (sparks: Emitter) =>
  withOwner('webgpu', async (owner) => {
    using host = createSimulationHost()
    const renderer = fixtureRenderer(host)
    const drawing = drawing3D(renderer, batchStore3D())
    const material = { ...clay, id: sparks.material, shading: 'unlit', colour: '#906030' }
    await drawing.load({
      manifest: { ...manifest, assets: [], content: [{ id: material.id, kind: material.kind, path: 'ember.json' }] },
      read: async () => new Blob([JSON.stringify(material)]),
    })
    const main = graphView(owner, [], () => 0)
    const targets = targetSet(owner.texture, () => 0)
    const second = graphView({ ...owner, targets }, [], () => 0, [], renderer, true)
    const look = plainLook()
    const state = await definitionOf(look)!.load(owner, main.controls, null)
    const selection = selectLook3D([look], new Map([[look, state]]), look.name, undefined, owner.gpu)
    const passes = look.start.passes
    selection.setLook3D({ passes: { ...passes, medium: { ...passes.medium, gpuParticles: 128 } } })
    selection.frame('medium', false)
    main.sync(selection, 'medium')
    const shot = { position3D: { x: 0, y: 1, z: 5 }, target3D: { x: 0, y: 1, z: 0 } }
    const matrix = projection(shot, [320, 180], { left: 0, top: 0, right: 320, bottom: 180 })
    const time = { startTick: 7, tick: 31, tickProgress: 0.25 }
    const impact = { position3D: { x: 0, y: 0, z: 0 } }
    const draw = async (view: typeof main) => {
      view.draw(
        drawing.list(matrix, () => {}),
        shot,
        { postSolid() {}, beforePresent() {} },
      )
      return assetDigest(await view.readScreen())
    }
    const sample = (file: Emitter, budget: number, copies = 1) => {
      drawing.begin()
      drawParticles(
        renderer,
        Array.from({ length: copies }, () => ({ file, time, impact })),
        budget,
        false,
      )
      return draw(main)
    }
    const baseline = owner.bytes().buffers
    let result
    try {
      main.controls.resize(320, 180)
      const fixed = { ...sparks, count: 1, spread: 0, speed: { least: 2, most: 2 }, colours: ['#80c0ff'] }
      const cpu = await sample(fixed, 0)
      const gpu = await sample(fixed, 1)
      const cloud = await sample(sparks, 64)
      const bytes = owner.bytes().buffers
      const other = async (tier: 'low' | 'medium') => {
        second.sync({ ...selection, ...selection.forView(undefined, tier, []) }, tier)
        const image = await draw(second)
        return { image, bytes: owner.bytes().buffers, compute: second.trace().some(({ node }) => node === 'particles') }
      }
      const low = await other('low')
      const medium = await other('medium')
      main.controls.resize(321, 180)
      main.controls.resize(320, 180)
      const rebuilt = await sample(sparks, 64)
      const together = await sample({ ...sparks, gpu: { ...sparks.gpu!, count: 64 } }, 128, 2)
      result = { cpu, gpu, cloud, low, medium, bytes, rebuilt, together, baseline }
    } finally {
      second.controls.close()
      main.controls.close()
    }
    return { ...result, released: owner.bytes().buffers }
  })
