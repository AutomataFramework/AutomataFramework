import { NodeMaterial, QuadMesh } from 'three/webgpu'
import { colourMatrixFilter } from './matrix.ts'
import { texture } from 'three/tsl'
import { globalValues } from '../owner/globals.ts'
import { filterAccess } from '../../feedback-requests/presentation.ts'
import type { Json } from '../../lib/json.ts'
import type { FrameView } from '../../view/stage.ts'
import { completeChoice, shaderBindings } from '../programs/program.ts'
import type { GpuTexture, RenderOwner, ShaderNode } from '../contract/types.ts'
import type { FilterAccess, FilterEntry, ScreenFilter } from '../../view/filters.ts'

/**
 * Resolves a list of filter settings against registered filters.
 * @param filters - Available filter definitions.
 * @param entries - Ordered filter requests.
 */
export function filterSteps(
  filters: readonly ScreenFilter[],
  entries: readonly FilterEntry[],
): { id: string; filter: ScreenFilter; settings: Json }[] {
  const registry = [colourMatrixFilter, ...filters]
  const groups: Record<ScreenFilter['space'], Step[]> = { scene: [], upscale: [], display: [] }
  for (const { id, name, on, settings } of entries) {
    if (!on) continue
    const filter = registry.findLast((item) => item.name === name)
    if (!filter) throw Error('Unknown filter ' + name)
    groups[filter.space].push({ id, filter, settings: filter.settings.schema.parse(settings) as Json })
  }
  return Object.values(groups).flat()
}

type Step = ReturnType<typeof filterSteps>[number]
/**
 * Texture inputs are the current image, previous image or a bound table. Other inputs consume the uniform block in declaration order.
 * @param access - Presentation settings when the step is built.
 * @param globals - Looks up a shared uniform by name.
 */
export function filterStep(
  { filter, settings }: Step,
  globals: RenderOwner['globalUniforms']['node'] = globalValues().node,
  access: FilterAccess = filterAccess(),
) {
  const { shader } = filter
  const { parameters } = completeChoice(shader)
  const features = filter.features?.(settings, access) ?? []
  const {
    inputs: bindings,
    result: { colour },
  } = shaderBindings(shader, { features, parameters }, globals)
  return {
    features,
    bindTable: bindings.get('table')?.set,
    colour,
    history: bindings.has('previous'),
    update(image: GpuTexture, previous: GpuTexture | undefined, frame: FrameView, current: FilterAccess) {
      const { width, height } = image.description
      const values = filter.uniforms(filter.safe?.(settings, current) ?? settings, frame)
      let offset = 0
      for (const [name, { set, count }] of bindings) {
        if (name === 'table') continue
        if (count === undefined) set(name === 'previous' ? (previous ?? image) : image)
        else if (name === 'imageSize') set([width, height])
        else {
          set(values.subarray(offset, offset + count))
          offset += count
        }
      }
    },
  }
}

function filterQuad(colour: ShaderNode) {
  const material = new NodeMaterial()
  material.fragmentNode = colour
  return new QuadMesh(material) as QuadMesh & { material: NodeMaterial }
}

/**
 * One runner per view. Only steps that read previous frames retain a second texture.
 * @param owner - Owner of rendering resources.
 * @param filters - Available filter definitions.
 * @param entries - Ordered filter settings.
 */
export function filterRunner(owner: RenderOwner, filters: readonly ScreenFilter[], entries: readonly FilterEntry[]) {
  const { renderer } = owner
  const steps: (Step & {
    quad?: ReturnType<typeof filterQuad>
    built?: ReturnType<typeof filterStep>
    prior?: GpuTexture | undefined
    spare?: GpuTexture | undefined
  })[] = filterSteps(filters, entries)
  function reset() {
    for (const item of steps) {
      item.prior?.destroy()
      item.spare?.destroy()
      item.prior = item.spare = undefined
    }
  }
  let last: string | undefined
  const picture = texture()
  const present = filterQuad(picture)
  return {
    draw(source: GpuTexture, frame: FrameView, access: FilterAccess) {
      const before = renderer.getRenderTarget()
      let output = source
      try {
        const { width: across, height: down, format } = source.description
        const size = [frame.width, frame.height, across, down, format].join()
        const resized = size !== last
        if (resized) reset()
        const historyReset = resized || !!frame.historyReset
        const nativeWidth = frame.nativeWidth ?? across
        const nativeHeight = frame.nativeHeight ?? down
        for (const item of steps) {
          const {
            id,
            prior,
            filter: { space, filter, historySource },
          } = item
          const built = (item.built ??= filterStep(item, owner.globalUniforms.node, access))
          const image = output
          const { width, height } = space === 'scene' ? image.description : frame
          output = item.spare ??= owner.texture(id, {
            width,
            height,
            format: 'rgba8unorm',
            use: ['read', 'target'],
            ...(filter && { filter }),
          })
          built.update(
            image,
            historyReset ? undefined : prior,
            { ...frame, width, height, nativeWidth, nativeHeight, historyReset },
            access,
          )
          renderer.setRenderTarget(owner.target([output]))
          item.quad ??= filterQuad(built.colour)
          item.quad.render(renderer)
          if (!built.history) continue
          if (historySource === 'input') {
            item.prior ??= owner.texture(id + ' input', { ...image.description, use: ['read', 'target'] })
            renderer.copyTextureToTexture(image.texture, item.prior.texture)
          } else {
            item.spare = prior
            item.prior = output
          }
        }
        last = size
      } finally {
        renderer.setRenderTarget(before)
      }
      picture.value = output.texture
      present.render(renderer)
      return output
    },
    destroy() {
      reset()
      for (const step of steps) step.quad?.material.dispose()
      present.material.dispose()
    },
  }
}
