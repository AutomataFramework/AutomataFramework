import { NodeMaterial, QuadMesh } from 'three/webgpu'
import { texture } from 'three/tsl'
import type { Json } from '../../lib/json.ts'
import type { FrameView } from '../../view/stage.ts'
import { inputLength, shaderInput } from '../programs/program.ts'
import type { GpuTexture, RenderOwner, ShaderNode } from '../contract/types.ts'
import { reservedFilterNames, type FilterAccess, type FilterEntry, type ScreenFilter } from '../../view/filters.ts'

/**
 * Resolves a list of filter settings against registered filters.
 * @param filters - Available filter definitions.
 * @param entries - Ordered filter requests.
 */
export function filterSteps(
  filters: readonly ScreenFilter[],
  entries: readonly FilterEntry[],
): { id: string; filter: ScreenFilter; settings: Json }[] {
  const reserved: readonly string[] = reservedFilterNames
  for (const { name } of filters) if (reserved.includes(name)) throw Error('"' + name + '" is a reserved filter name.')
  const scene: Step[] = [],
    display: Step[] = []
  for (const { id, name, on, settings } of entries) {
    if (!on || reserved.includes(name)) continue
    const filter = filters.findLast((item) => item.name === name)
    if (!filter) throw Error('Register filter "' + name + '" in the game module.')
    const group = filter.space === 'scene' ? scene : display
    group.push({ id, filter, settings: filter.settings.schema.parse(settings) as Json })
  }
  return [...scene, ...display]
}

type Step = ReturnType<typeof filterSteps>[number]
/**
 * Texture inputs are image and optional previous. Other inputs consume the uniform block in declaration order.
 * @param globals - Looks up a shared uniform by name.
 */
export function filterStep(
  { filter, settings }: Step,
  globals: RenderOwner['globalUniforms']['node'] = (name) => {
    throw Error('Unknown global uniform ' + name)
  },
) {
  const { shader } = filter
  const parameters = Object.fromEntries(shader.parameters.map((p) => [p.name, p.default]))
  const bindings = new Map(shader.inputs.map((input) => [input.name, shaderInput(input, parameters)]))
  const features: string[] = []
  if (filter.name === 'grade') {
    const { sharpness, deband } = settings as import('../../colour/grade.ts').GradeSettings
    if (sharpness) features.push('SHARPEN')
    if (deband) features.push('DEBAND')
  }
  const { colour } = shader.build({
    globals,
    choice: {
      features,
      parameters,
    },
    input(name): ShaderNode {
      const binding = bindings.get(name)
      if (!binding) throw Error('Undeclared filter input ' + name)
      return binding.node
    },
  })
  return {
    colour,
    history: bindings.has('previous'),
    update(image: GpuTexture, previous: GpuTexture | undefined, frame: FrameView, access: FilterAccess) {
      const { width, height } = image.description
      const values = filter.uniforms(filter.safe?.(settings, access) ?? settings, frame)
      let offset = 0
      for (const input of shader.inputs) {
        const { name, type } = input
        const binding = bindings.get(name)!
        if (type === 'texture') binding.set(name === 'previous' ? (previous ?? image) : image)
        else if (name === 'imageSize') binding.set([width, height])
        else {
          const count =
            (inputLength(input.length, parameters) ?? 1) *
            (type === 'f32' ? 1 : type === 'mat4' ? 16 : Number(type.at(-1)))
          binding.set(values.subarray(offset, offset + count))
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
 * One runner per view. Only a step that reads its previous output needs a second target.
 * @param owner - Owner of rendering resources.
 * @param filters - Available filter definitions.
 * @param entries - Ordered filter settings.
 */
export function filterRunner(owner: RenderOwner, filters: readonly ScreenFilter[], entries: readonly FilterEntry[]) {
  const { renderer } = owner
  const steps = filterSteps(filters, entries).map((step) => {
    const { colour, history, update } = filterStep(step, owner.globalUniforms.node)
    const quad = filterQuad(colour)
    let prior: GpuTexture | undefined, spare: GpuTexture | undefined
    function reset() {
      prior?.destroy()
      spare?.destroy()
      prior = spare = undefined
    }
    return {
      run(image: GpuTexture, frame: FrameView, access: FilterAccess) {
        const { width, height } = step.filter.space === 'scene' ? image.description : frame
        const held = (prior ?? spare)?.description
        if (held && (held.width !== width || held.height !== height)) reset()
        const output = spare ?? owner.texture(step.id, { width, height, format: 'rgba8unorm', use: ['read', 'target'] })
        update(image, prior, { ...frame, width, height }, access)
        renderer.setRenderTarget(owner.target([output]))
        quad.render(renderer)
        spare = history ? prior : output
        prior = history ? output : undefined
        return output
      },
      destroy() {
        reset()
        quad.material.dispose()
      },
    }
  })
  const picture = texture()
  const quad = filterQuad(picture)
  return {
    draw(source: GpuTexture, frame: FrameView, access: FilterAccess) {
      const before = renderer.getRenderTarget()
      let output = source
      try {
        for (const step of steps) output = step.run(output, frame, access)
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
