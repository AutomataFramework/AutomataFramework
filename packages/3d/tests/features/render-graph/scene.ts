import { textureLoad, ivec2, attribute, Discard, Fn, float, screenUV, vec4 } from 'three/tsl'
import { Mesh, Scene, type TextureNode } from 'three/webgpu'
import {
  programGeometry,
  setOwner,
  unpackDepth,
  unpackOwner,
  type RenderOwner,
  type ShaderSource,
} from '@automataframework/core/render'
import { withOwner, type Api } from '../../../../core/tests/lib/shader-fixture.ts'
import { createRenderGraph3D, renderView3D } from '../../../src/render-graph/graph.ts'
import { nativeGrid3D } from '../../../src/vintage/settings/settings.ts'
import type { RenderNode3D } from '../../../src/render-graph/types.ts'
import { frame } from './frame.ts'

function sweep(owner: RenderOwner) {
  const { targets } = owner
  let count = 0
  for (let short = 300; short <= 3000; short++) {
    const grid = nativeGrid3D(short * 2, short)
    targets.resize(grid.width, grid.height)
    const graph = createRenderGraph3D(owner, [
      {
        name: 'grid',
        reads: [],
        writes: ['colour', 'depth'],
        build(context) {
          const result = context.scene({ name: 'grid' })
          const { width, height } = (result.colour as TextureNode).value
          if (height !== 360 || width !== 720) throw Error('Wrong grid at ' + short)
          count++
          return result
        },
      },
    ])
    graph.destroy()
  }
  return count
}

async function history(owner: RenderOwner) {
  const { targets } = owner
  targets.add('accumulated', { format: 'rgba8unorm', history: true })
  const graph = createRenderGraph3D(owner, [
    {
      name: 'accumulate',
      reads: [],
      writes: ['accumulated'],
      build(context) {
        const previous = context.previous('accumulated') as TextureNode
        return { accumulated: textureLoad(previous, ivec2(0)).add(vec4(0.2, 0, 0, 0)) }
      },
    },
  ])
  async function read() {
    graph.run(frame(2, 1))
    return (await owner.read(targets.get('accumulated')))[0]
  }
  const first = await read()
  await new Promise(requestAnimationFrame)
  const second = await read()
  targets.forget()
  const reset = await read()
  graph.destroy()
  return [first, second, reset]
}

function refusal(build: () => unknown) {
  try {
    build()
  } catch (error) {
    return String(error)
  }
  return ''
}

export const scene = (api: Api) =>
  withOwner(api, async (owner) => {
    const { targets } = owner
    targets.add('colour', { format: 'rgba8unorm' })
    targets.add('owner', { format: 'rgba8unorm' })
    targets.add('depth', { format: 'depth24plus' })
    owner.renderer.setPixelRatio(1.75)
    const count = sweep(owner)
    targets.resize(2, 1)
    const view = frame(2, 1)
    const geometry = programGeometry('screen')
    function plane(overlay: boolean) {
      const source: ShaderSource = {
        name: overlay ? 'overlay' : 'base',
        features: [],
        parameters: [],
        inputs: [],
        build: () => ({
          position: vec4(attribute<'vec3'>('position', 'vec3'), 1),
          depth: float(overlay ? 0.2 : 0.4),
          colour: Fn(() => {
            if (overlay) Discard(screenUV.x.lessThan(0.5))
            return overlay ? vec4(0, 0, 1, 1) : vec4(1, 0, 0, 1)
          })(),
        }),
      }
      const mesh = new Mesh(geometry, owner.programs.program(source).material)
      mesh.frustumCulled = false
      setOwner(mesh, overlay ? 82 : 513)
      return new Scene().add(mesh)
    }
    const base = plane(false),
      overlay = plane(true)
    const missingAttachments = refusal(() => owner.target([]))
    const shadow = createRenderGraph3D(owner, [
      {
        name: 'shadow',
        reads: [],
        writes: ['depth'],
        build: (context) => context.scene({ name: 'shadow', scene: base, colour: null, clear: [0, 0, 0, 0] }),
      },
    ])
    shadow.run(view)
    const shadowDepth = [...unpackDepth(await owner.read(targets.get('depth')))]
    const attachments = owner.target([], targets.get('depth')).textures.length
    shadow.destroy()
    let builds = 0,
      updates = 0
    const solid: RenderNode3D = {
      name: 'solid',
      reads: [],
      writes: ['colour', 'owner', 'depth'],
      build(context) {
        builds++
        return context.scene({ name: 'solid', scene: base, draws: 'solid', outputs: ['owner'], clear: [0, 0, 0, 0] })
      },
      update() {
        updates++
      },
    }
    const clear: RenderNode3D = {
      name: 'glass',
      reads: [],
      writes: ['colour', 'depth'],
      after: ['solid'],
      when: (f) => f.fading,
      build: (context) => context.scene({ name: 'glass', scene: overlay, draws: 'clear' }),
    }
    const forbidden = refusal(() =>
      createRenderGraph3D(owner, [
        {
          ...clear,
          after: [],
          build: (context) => context.scene({ name: 'glass', draws: 'clear', outputs: ['owner'] }),
        },
      ]),
    )
    const incomplete = createRenderGraph3D(owner, [{ ...solid, reads: ['unknown'] }])
    incomplete.run(view)
    const badInput = incomplete.trace()[0]
    incomplete.destroy()
    const badHistory = refusal(() =>
      createRenderGraph3D(owner, [{ ...solid, build: (context) => ({ colour: context.previous('colour') }) }]),
    )
    const lifecycle: string[] = []
    const compute: RenderNode3D = {
      name: 'particles',
      reads: [],
      writes: [],
      compute: 'optional',
      destroy: () => lifecycle.push('particles destroyed'),
      build() {
        throw Error('must skip')
      },
    }
    const required =
      api === 'webgl2' ? refusal(() => createRenderGraph3D(owner, [{ ...compute, compute: 'required' }])) : ''
    let clock = 0
    const active: RenderNode3D = {
      ...solid,
      resize: (_, width, height) => lifecycle.push(`resize ${width}x${height}`),
      shutdown: () => lifecycle.push('shutdown'),
      destroy: () => lifecycle.push('solid destroyed'),
    }
    const graph = createRenderGraph3D(owner, [...(api === 'webgl2' ? [compute] : []), clear, active], () => ++clock)
    graph.run(view)
    const skipped = graph.trace().find((line) => line.node === 'glass')!.skipped
    graph.run({ ...view, fading: true })
    const colour = [...(await owner.read(targets.get('colour')))]
    const ids = [...unpackOwner(await owner.read(targets.get('owner')))]
    const depth = [...unpackDepth(await owner.read(targets.get('depth')))]
    const pane = owner.renderTexture('pane', { width: 3, height: 1, colour: 'rgba8unorm', depth: true })
    renderView3D(owner, pane, { frame: view, pass: { name: 'pane', draws: 'solid', scene: base, clear: [0, 0, 0, 0] } })
    const pixels = [...(await pane.read())]
    const trace = graph.trace()
    graph.destroy()
    graph.destroy()
    geometry.dispose()
    pane.destroy()
    return {
      shadowDepth,
      attachments,
      missingAttachments,
      history: await history(owner),
      lifecycle,
      count,
      colour,
      ids,
      depth,
      pixels,
      trace,
      builds,
      updates,
      forbidden,
      badInput,
      badHistory,
      required,
      skipped,
      timing: owner.gpu.features.has('timestamp-query'),
    }
  })
