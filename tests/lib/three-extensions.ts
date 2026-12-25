import type { Page } from '@playwright/test'

/**
 * Every WebGL2 extension that a page drawn through `three` 0.188.0 may ask for. The library asks for the first twelve
 * when it starts (`WebGLBackend.js`). `RenderOwner.destroy` asks for the last one, and it is the only one that the
 * framework's own code asks for (rule K16). A new version of `three` that asks for another name fails until its own pull
 * request adds the name here.
 */
export const threeExtensions = [
  'EXT_color_buffer_float',
  'WEBGL_clip_cull_distance',
  'OES_texture_float_linear',
  'EXT_color_buffer_half_float',
  'WEBGL_multisampled_render_to_texture',
  'WEBGL_render_shared_exponent',
  'WEBGL_multi_draw',
  'OVR_multiview2',
  'EXT_clip_control',
  'EXT_disjoint_timer_query_webgl2',
  'KHR_parallel_shader_compile',
  'OES_draw_buffers_indexed',
  'WEBGL_lose_context',
] as const

type Hidden = readonly string[] | 'all'
/** Throws in the page on any other name. A hidden name is answered as a browser without the extension would. */
export function limitExtensions(page: Page, hidden: Hidden = []) {
  return page.addInitScript(recordExtensions, { allowed: threeExtensions as readonly string[], hidden })
}
function recordExtensions({ allowed, hidden: names }: { allowed: readonly string[]; hidden: Hidden }) {
  const prototype = WebGL2RenderingContext.prototype
  const formats = new Set<number>([
    prototype.RED_INTEGER,
    prototype.RG_INTEGER,
    prototype.RGB_INTEGER,
    prototype.RGBA_INTEGER,
  ])
  for (const prefix of ['R', 'RG', 'RGB', 'RGBA'])
    for (const suffix of ['8I', '8UI', '16I', '16UI', '32I', '32UI'])
      formats.add(Reflect.get(prototype, prefix + suffix))
  formats.add(prototype.RGB10_A2UI)
  for (const operation of [
    'texStorage2D',
    'texStorage3D',
    'texImage2D',
    'texImage3D',
    'renderbufferStorage',
    'renderbufferStorageMultisample',
  ]) {
    const original = Reflect.get(prototype, operation)
    Reflect.set(prototype, operation, function (this: WebGL2RenderingContext, ...args: unknown[]) {
      const format = Number(args[operation === 'renderbufferStorage' ? 1 : 2])
      if (formats.has(format)) throw Error('Unexpected integer WebGL2 target ' + format)
      return Reflect.apply(original, this, args)
    })
  }
  const asked = new Set<string>()
  Object.assign(globalThis, { askedExtensions: asked })
  const hides = (name: string) => names === 'all' || names.includes(name)
  const { getExtension, getSupportedExtensions } = WebGL2RenderingContext.prototype
  Object.assign(WebGL2RenderingContext.prototype, {
    getExtension(this: WebGL2RenderingContext, name: string) {
      if (!allowed.includes(name)) throw Error(`The page asked WebGL2 for ${name}, which is not on the recorded list.`)
      asked.add(name)
      // Losing a context is how a page gives it back. No picture depends on it.
      if (hides(name) && name !== 'WEBGL_lose_context') return null
      return (getExtension as (this: WebGL2RenderingContext, name: string) => unknown).call(this, name)
    },
    getSupportedExtensions(this: WebGL2RenderingContext) {
      return getSupportedExtensions.call(this)?.filter((name) => !hides(name)) ?? null
    },
  })
}
export const recordPageExtensions = () => recordExtensions({ allowed: threeExtensions, hidden: [] })
