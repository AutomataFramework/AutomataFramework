import { RenderTarget, type DepthTexture, type WebGPURenderer } from 'three/webgpu'
import type {
  GpuTexture,
  RenderTexture,
  RenderTextureDescription,
  TargetSet,
  TextureDescription,
} from '../contract/types.ts'

type Make = (name: string, description: TextureDescription) => GpuTexture

/** What the library knows of a target. No public call gives it. */
type Library = {
  _textures: { get(target: RenderTarget): { width?: number; height?: number; sampleCount?: number } }
  backend: { textureUtils?: { deallocateRenderBuffers?(target: RenderTarget): void } }
}

/** The pictures that one pass draws into. The library wants them in one object, and each still has one owner. */
export function targetGroups(renderer: WebGPURenderer) {
  const { _textures: library, backend } = renderer as unknown as Library
  /** Lets the pictures of a target go without freeing them, because something else owns them. */
  function dissolve(target: RenderTarget) {
    // WebGL2 frees the framebuffers of a target with its pictures, and this one has none left when it goes.
    backend.textureUtils?.deallocateRenderBuffers?.(target)
    target.textures.length = 0
    target.depthTexture = null
    target.dispose()
  }
  const groups = new Map<string, RenderTarget>()
  const initialized = new WeakSet<GpuTexture>()
  return {
    /** The first picture takes the colour of a program. Each other one takes the output with its name. */
    of(colours: readonly GpuTexture[], depth?: GpuTexture): RenderTarget {
      const key = [...colours.map(({ texture }) => texture.id), depth?.texture.id].join()
      const found = groups.get(key)
      if (found) return found
      const parts = depth ? [...colours, depth] : colours
      const [first] = parts
      if (!first) throw Error('Empty render target.')
      const { width, height } = first.description
      for (const { name, description } of parts)
        if (description.width !== width || description.height !== height)
          throw Error(
            `Target size mismatch: ${name} (${description.width}x${description.height}), ${first.name} (${width}x${height}).`,
          )
      const target = new RenderTarget(width, height, {
        count: colours.length,
        depthBuffer: Boolean(depth),
        stencilBuffer: depth?.description.format === 'depth24plus-stencil8',
        ...(depth && { depthTexture: depth.texture as DepthTexture }),
      })
      target.textures = colours.map(({ name, texture }, index) =>
        Object.assign(texture, { name: index ? name : 'output' }),
      )
      // For a target of an unknown size the library makes every picture again, and what was drawn before is lost.
      const state = Object.assign(library.get(target), { width, height, sampleCount: 1 })
      // r188 otherwise clears shared depth the first time a second framebuffer loads it without colour clears.
      if (depth)
        Object.defineProperty(state, 'depthInitialized', {
          get: () => initialized.has(depth),
          set: (ready: boolean) => {
            if (ready) initialized.add(depth)
            else initialized.delete(depth)
          },
        })
      groups.set(key, target)
      return target
    },
    release({ texture }: GpuTexture) {
      for (const [key, target] of groups) {
        if (target.depthTexture !== texture && !target.textures.includes(texture)) continue
        dissolve(target)
        groups.delete(key)
      }
    },
  }
}
export type TargetGroups = ReturnType<typeof targetGroups>

/**
 * Creates a collection of render targets keyed to frame use.
 * @param make - Allocates a render target.
 * @param frame - Reads the current frame number.
 */
export function targetSet(make: Make, frame: () => number): TargetSet {
  type Target = Parameters<TargetSet['add']>[1] & {
    frame: () => number
    now?: GpuTexture | undefined
    before?: GpuTexture | undefined
    drawnAt?: number
  }
  const all = new Map<string, Target>()
  let width = 1
  let height = 1
  function release(target: Target, historyOnly = false) {
    if (!historyOnly) {
      target.now?.destroy()
      delete target.now
    }
    target.before?.destroy()
    delete target.before
    delete target.drawnAt
  }
  function find(name: string, turn = true) {
    const target = all.get(name)
    if (!target) throw Error(`No target is named "${name}". The view has: ${[...all.keys()].join(', ') || 'none'}.`)
    if (!turn) return target
    const { size } = target
    const held = (target.now ?? target.before)?.description
    if (size && held && (size.width !== held.width || size.height !== held.height)) release(target)
    if (target.drawnAt !== undefined && target.drawnAt !== target.frame()) {
      const spare = target.before
      target.before = target.now
      target.now = spare
      delete target.drawnAt
    }
    return target
  }
  return {
    get width() {
      return width
    },
    get height() {
      return height
    },
    add(name, options) {
      if (all.has(name)) throw Error(`Duplicate target "${name}".`)
      all.set(name, { frame, ...options })
    },
    get(name) {
      const target = find(name)
      const { format, scale = 1, storage, size, filter = 'nearest' } = target
      target.now ??= make(name, {
        width: size?.width ?? Math.max(1, Math.round(width * scale)),
        height: size?.height ?? Math.max(1, Math.round(height * scale)),
        format,
        filter,
        use: storage ? ['read', 'storage'] : ['read', 'target'],
      })
      if (target.history) target.drawnAt = target.frame()
      return target.now
    },
    stencil(name, enabled) {
      const target = all.get(name)
      if (!target || enabled === (target.format === 'depth24plus-stencil8')) return
      release(target)
      target.format = enabled ? 'depth24plus-stencil8' : 'depth24plus'
    },
    hasHistory: (name) => !!find(name, false).history,
    previous: (name) => find(name).before,
    forget() {
      for (const target of all.values()) release(target, true)
    },
    resize(across, down) {
      if (across === width && down === height) return
      width = across
      height = down
      for (const target of all.values()) release(target)
    },
    destroy() {
      for (const target of all.values()) release(target)
      all.clear()
    },
  }
}

export function renderTexture(
  name: string,
  { width, height, colour, depth, owner }: RenderTextureDescription,
  make: Make,
  read: (texture: GpuTexture) => Promise<Uint8Array>,
  groups: TargetGroups,
): RenderTexture {
  const part = (label: string, format: TextureDescription['format']) =>
    make(label, { width, height, format, use: ['read', 'target'] })
  const texture = part(name, colour)
  const colours = [texture]
  if (owner) colours.push(part('owner', 'rgba8unorm'))
  const depths = depth ? part(name + ' depth', 'depth24plus') : undefined
  return {
    name,
    width,
    height,
    texture,
    target: groups.of(colours, depths),
    read: () => read(texture),
    destroy() {
      for (const made of colours) made.destroy()
      depths?.destroy()
    },
  }
}
