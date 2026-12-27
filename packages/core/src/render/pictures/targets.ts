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
  const groups = new Map<string, { target: RenderTarget; parts: readonly GpuTexture[] }>()
  const initialized = new WeakSet<GpuTexture>()
  const numbers = new WeakMap<GpuTexture, number>()
  let next = 0
  const numberOf = (texture: GpuTexture) => {
    if (!numbers.has(texture)) numbers.set(texture, next++)
    return numbers.get(texture)!
  }
  return {
    /** The first picture takes the colour of a program. Each other one takes the output with its name. */
    of(colours: readonly GpuTexture[], depth?: GpuTexture): RenderTarget {
      const key = [...colours.map(numberOf), '|', depth ? numberOf(depth) : ''].join()
      const found = groups.get(key)
      if (found) return found.target
      const first = colours[0] ?? depth
      if (!first) throw Error('A render target needs a colour or depth picture.')
      const { width, height } = first.description
      const parts = depth ? [...colours, depth] : colours
      for (const { name, description } of parts)
        if (description.width !== width || description.height !== height)
          throw Error(
            `"${name}" is ${description.width} × ${description.height}, and "${first.name}" is ${width} × ${height}. One pass draws one size.`,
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
      Object.assign(library.get(target), { width, height, sampleCount: 1 })
      // r188 otherwise clears shared depth the first time a second framebuffer loads it without colour clears.
      if (depth)
        Object.defineProperty(library.get(target), 'depthInitialized', {
          get: () => initialized.has(depth),
          set: (ready: boolean) => {
            if (ready) initialized.add(depth)
            else initialized.delete(depth)
          },
        })
      groups.set(key, { target, parts })
      return target
    },
    release(texture: GpuTexture) {
      for (const [key, { target, parts }] of groups) {
        if (!parts.includes(texture)) continue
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
  type Target = { options: Parameters<TargetSet['add']>[1]; now?: GpuTexture; before?: GpuTexture; drawnAt?: number }
  const all = new Map<string, Target>()
  let width = 1
  let height = 1
  function release(target: Target) {
    target.now?.destroy()
    target.before?.destroy()
    delete target.now
    delete target.before
    delete target.drawnAt
  }
  function find(name: string) {
    const target = all.get(name)
    if (!target) throw Error(`No target is named "${name}". The view has: ${[...all.keys()].join(', ') || 'none'}.`)
    return target
  }
  /** The first use in a new frame turns the picture of the last one into the earlier picture. */
  function turn(target: Target) {
    if (!target.options.history || target.drawnAt === undefined || target.drawnAt === (target.options.frame ?? frame)())
      return
    const spare = target.before
    if (target.now) target.before = target.now
    if (spare) target.now = spare
    else delete target.now
    delete target.drawnAt
  }
  return {
    get width() {
      return width
    },
    get height() {
      return height
    },
    add(name, options) {
      if (all.has(name)) throw Error(`The view already has a target named "${name}".`)
      all.set(name, { options })
    },
    get(name) {
      const target = find(name)
      turn(target)
      const { format, scale = 1, storage } = target.options
      target.now ??= make(name, {
        width: target.options.size?.width ?? Math.max(1, Math.round(width * scale)),
        height: target.options.size?.height ?? Math.max(1, Math.round(height * scale)),
        format,
        filter: target.options.filter ?? 'nearest',
        use: storage ? ['read', 'storage'] : ['read', 'target'],
      })
      target.drawnAt = (target.options.frame ?? frame)()
      return target.now
    },
    stencil(name, enabled) {
      const target = all.get(name)
      if (!target) return
      const format = enabled ? 'depth24plus-stencil8' : 'depth24plus'
      if (target.options.format === format || (!enabled && target.options.format !== 'depth24plus-stencil8')) return
      release(target)
      target.options = { ...target.options, format }
    },
    hasHistory: (name) => !!find(name).options.history,
    previous(name) {
      const target = find(name)
      turn(target)
      return target.before
    },
    forget() {
      for (const target of all.values()) {
        target.before?.destroy()
        delete target.before
        delete target.drawnAt
      }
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
  const owners = owner && part('owner', 'rgba8unorm')
  const depths = depth && part(name + ' depth', 'depth24plus')
  const parts = [texture, owners, depths].filter((made) => typeof made === 'object')
  return {
    name,
    width,
    height,
    texture,
    target: groups.of(owners ? [texture, owners] : [texture], depths || undefined),
    read: () => read(texture),
    destroy() {
      for (const made of parts) made.destroy()
    },
  }
}
