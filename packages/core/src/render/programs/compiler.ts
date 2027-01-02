import { Mesh, OrthographicCamera, RenderTarget, Scene, DepthTexture, type WebGPURenderer } from 'three/webgpu'
import { formats, isDepth } from '../pictures/formats.ts'
import { programGeometry } from './geometry.ts'
import type { PipelineEntry, ShaderProgram, TextureFormat } from '../contract/types.ts'

type Program = { handle: ShaderProgram; outputs: readonly string[] }

export function hiddenCompiler(renderer: WebGPURenderer) {
  // The library frees a pipeline with the last thing that uses it, so what `build` made stays until the end.
  const hidden = new Map<string, Mesh | RenderTarget>()
  function keep<Kept extends Mesh | RenderTarget>(key: string, make: () => Kept) {
    if (!hidden.has(key)) hidden.set(key, make())
    return hidden.get(key) as Kept
  }
  function hiddenTarget({ outputs }: Program, targets: readonly TextureFormat[]) {
    const colours = targets.filter((format) => !isDepth(format))
    const depth = targets.find(isDepth)
    const names = ['output', ...outputs, 'owner'].slice(0, colours.length)
    return keep('target:' + [...targets, ...names].join(), () => {
      const target = new RenderTarget(1, 1, {
        count: colours.length,
        depthBuffer: Boolean(depth),
        stencilBuffer: depth === 'depth24plus-stencil8',
      })
      for (const [index, texture] of target.textures.entries()) {
        const { format, type } = formats[colours[index]!]
        Object.assign(texture, { name: names[index], format, type })
      }
      if (depth) {
        const { format, type } = formats[depth]
        target.depthTexture = Object.assign(new DepthTexture(1, 1), { format, type })
      }
      return target
    })
  }
  const camera = new OrthographicCamera()
  /** Asks the library for a pipeline, and gives the promise that may never settle. */
  function compile(program: Program, entry: PipelineEntry) {
    const { key, material } = program.handle
    const { geometry, targets } = entry
    const mesh = keep('mesh:' + key + geometry, () =>
      Object.assign(new Mesh(programGeometry(geometry), material), { frustumCulled: false }),
    )
    const target = targets.length ? hiddenTarget(program, targets) : null
    const before = renderer.getRenderTarget()
    const depth = renderer.depth
    renderer.setRenderTarget(target)
    // `compileAsync` takes the depth of the canvas for every target, and a draw takes the depth of its own.
    if (target) renderer.depth = target.depthBuffer
    try {
      return renderer.compileAsync(new Scene().add(mesh), camera)
    } finally {
      renderer.setRenderTarget(before)
      renderer.depth = depth
    }
  }
  return {
    compile,
    destroy() {
      for (const kept of hidden.values()) {
        if (kept instanceof Mesh) kept.geometry.dispose()
        else {
          kept.depthTexture?.dispose()
          kept.dispose()
        }
      }
      hidden.clear()
    },
  }
}
