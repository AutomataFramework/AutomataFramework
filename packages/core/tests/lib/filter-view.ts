import type { Texture, TextureNode } from 'three/webgpu'
import type { FrameView } from '../../src/index.ts'
import { lcdFilter, targetSet, type GpuTexture, type RenderOwner, type ScreenFilter } from '../../src/render.ts'
import { makeTexture } from '../../src/render/pictures/textures.ts'

export function filterView() {
  const live = new Set<GpuTexture>()
  const copied = new Map<Texture, Texture>()
  const texture: RenderOwner['texture'] = (name, description) => {
    const made = makeTexture(name, description, (released) => live.delete(released))
    live.add(made)
    return made
  }
  const targets = targetSet(texture, () => 0)
  const owner = {
    texture,
    targets,
    globalUniforms: {},
    target() {},
    renderer: {
      getRenderTarget() {},
      setRenderTarget() {},
      render() {},
      copyTextureToTexture(source: Texture, destination: Texture) {
        copied.set(destination, source)
      },
    },
  } as unknown as RenderOwner
  return { owner, live, copied }
}

export function observeFilter(options: Partial<ScreenFilter>) {
  const frames: FrameView[] = []
  let previous: TextureNode
  const filter: ScreenFilter = {
    ...lcdFilter,
    ...options,
    shader: {
      ...lcdFilter.shader,
      build(context) {
        previous = context.input('previous') as TextureNode
        return lcdFilter.shader.build(context)
      },
    },
    uniforms(settings, view) {
      frames.push(view)
      return lcdFilter.uniforms(settings, view)
    },
  }
  return { filter, frames, previous: () => previous.value }
}

export const requestFilter = ({ name }: ScreenFilter) => ({ id: name, name, on: true, settings: {} })
