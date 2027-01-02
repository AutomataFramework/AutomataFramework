import { NodeMaterial, QuadMesh } from 'three/webgpu'
import { colourMatrixFilter } from './matrix.ts'
import { texture } from 'three/tsl'
import { filterAccess } from '../../feedback-requests/presentation.ts'
import type { Json } from '../../lib/json.ts'
import type { FrameView } from '../../view/stage.ts'
import { inputLength, shaderInput } from '../programs/program.ts'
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
  const groups: Record<ScreenFilter['space'], Step[]> = { scene: [], upscale: [], display: [] }
  for (const { id, name, on, settings } of entries) {
    if (!on) continue
    const filter =
      filters.findLast((item) => item.name === name) ??
      (name === colourMatrixFilter.name ? colourMatrixFilter : undefined)
    if (!filter) throw Error('Register filter "' + name + '" in the game module.')
    groups[filter.space].push({ id, filter, settings: filter.settings.schema.parse(settings) as Json })
  }
  return [...groups.scene, ...groups.upscale, ...groups.display]
}

type Step = ReturnType<typeof filterSteps>[number]
/**
 * Texture inputs are the current image, previous image or a bound table. Other inputs consume the uniform block in declaration order.
 * @param access - Presentation settings when the step is built.
 * @param globals - Looks up a shared uniform by name.
 */
export function filterStep(
  { filter, settings }: Step,
  globals: RenderOwner['globalUniforms']['node'] = (name) => {
    throw Error('Unknown global uniform ' + name)
  },
  access: FilterAccess = filterAccess(),
) {
  const { shader } = filter
  const parameters = Object.fromEntries(shader.parameters.map((p) => [p.name, p.default]))
  const features = filter.features?.(settings, access) ?? []
  const inputs = shader.inputs.filter(({ feature }) => !feature || features.includes(feature))
  const bindings = new Map(inputs.map((input) => [input.name, shaderInput(input, parameters)]))
  const { colour } = shader.build({
    globals,
    choice: { features, parameters },
    input(name): ShaderNode {
      const binding = bindings.get(name)
      if (!binding) throw Error('Undeclared filter input ' + name)
      return binding.node
    },
  })
  return {
    features,
    bindTable: bindings.get('table')?.set,
    colour,
    history: bindings.has('previous'),
    update(image: GpuTexture, previous: GpuTexture | undefined, frame: FrameView, current: FilterAccess) {
      const { width, height } = image.description
      const values = filter.uniforms(filter.safe?.(settings, current) ?? settings, frame)
      let offset = 0
      for (const input of inputs) {
        const { name, type } = input
        if (name === 'table') continue
        const { set } = bindings.get(name)!
        if (type === 'texture') set(name === 'previous' ? (previous ?? image) : image)
        else if (name === 'imageSize') set([width, height])
        else {
          const count =
            (inputLength(input.length, parameters) ?? 1) *
            (type === 'f32' ? 1 : type === 'mat4' ? 16 : Number(type.at(-1)))
          set(values.subarray(offset, offset + count))
          offset += count
        }
      }
    },
  }
}

function filterQuad(colour: ShaderNode | null = null) {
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
  const steps = filterSteps(filters, entries).map((step) => {
    let built: ReturnType<typeof filterStep> | undefined
    const quad = filterQuad()
    let prior: GpuTexture | undefined, spare: GpuTexture | undefined
    function reset() {
      prior?.destroy()
      spare?.destroy()
      prior = spare = undefined
    }
    return {
      reset,
      run(image: GpuTexture, frame: FrameView, access: FilterAccess) {
        if (!built) {
          built = filterStep(step, owner.globalUniforms.node, access)
          quad.material.fragmentNode = built.colour
        }
        const { history, update } = built
        const { width, height } = step.filter.space === 'scene' ? image.description : frame
        const { filter, historySource } = step.filter
        spare ??= owner.texture(step.id, {
          width,
          height,
          format: 'rgba8unorm',
          use: ['read', 'target'],
          ...(filter && { filter }),
        })
        const output = spare
        update(image, frame.historyReset ? undefined : prior, { ...frame, width, height }, access)
        renderer.setRenderTarget(owner.target([output]))
        quad.render(renderer)
        if (history && historySource === 'input') {
          prior ??= owner.texture(step.id + ' input', image.description)
          renderer.copyTextureToTexture(image.texture, prior.texture)
        } else if (history) {
          spare = prior
          prior = output
        }
        return output
      },
      destroy() {
        reset()
        quad.material.dispose()
      },
    }
  })
  let last: { source: GpuTexture['description']; width: number; height: number } | undefined
  const picture = texture()
  const quad = filterQuad(picture)
  return {
    draw(source: GpuTexture, frame: FrameView, access: FilterAccess) {
      const before = renderer.getRenderTarget()
      let output = source
      try {
        const { width, height } = frame
        const resized =
          !last ||
          last.width !== width ||
          last.height !== height ||
          last.source.width !== source.description.width ||
          last.source.height !== source.description.height ||
          last.source.format !== source.description.format
        if (resized) for (const step of steps) step.reset()
        const view = {
          ...frame,
          historyReset: resized || !!frame.historyReset,
          nativeWidth: frame.nativeWidth ?? source.description.width,
          nativeHeight: frame.nativeHeight ?? source.description.height,
        }
        for (const step of steps) output = step.run(output, view, access)
        last = { width, height, source: source.description }
      } finally {
        renderer.setRenderTarget(before)
      }
      picture.value = output.texture
      quad.render(renderer)
      return output
    },
    destroy() {
      for (const step of steps) step.destroy()
      quad.material.dispose()
    },
  }
}
