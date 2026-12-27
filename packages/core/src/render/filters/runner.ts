import { NodeMaterial, QuadMesh } from 'three/webgpu'
import { texture } from 'three/tsl'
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
export function filterSteps(filters: readonly ScreenFilter[], entries: readonly FilterEntry[]) {
  const registry = new Map(filters.map((filter) => [filter.name, filter]))
  return entries
    .filter((entry) => entry.on)
    .map((entry) => {
      const filter = registry.get(entry.name)
      if (!filter) throw Error('Register the screen filter "' + entry.name + '" in the game module.')
      const settings = filter.settings.schema.parse(entry.settings) as Json
      return { id: entry.id, filter, settings }
    })
    .toSorted((a, b) => Number(a.filter.space === 'display') - Number(b.filter.space === 'display'))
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
    const material = new NodeMaterial()
    material.fragmentNode = colour
    const quad = new QuadMesh(material)
    let prior: GpuTexture | undefined, spare: GpuTexture | undefined
    function reset() {
      prior?.destroy()
      spare?.destroy()
      prior = spare = undefined
    }
    return {
      run(image: GpuTexture, frame: FrameView, access: FilterAccess) {
        const { width, height } = step.filter.space === 'scene' ? image.description : frame
        const held = prior ?? spare
        if (held && (held.description.width !== width || held.description.height !== height)) reset()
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
        material.dispose()
      },
    }
  })
  const material = new NodeMaterial()
  const quad = new QuadMesh(material)
  const picture = texture()
  material.fragmentNode = picture
  return {
    draw(source: GpuTexture, frame: FrameView, access: FilterAccess) {
      const before = renderer.getRenderTarget()
      try {
        const output = steps.reduce((image, step) => step.run(image, frame, access), source)
        picture.value = output.texture
        renderer.setRenderTarget(before)
        quad.render(renderer)
        return output
      } finally {
        renderer.setRenderTarget(before)
      }
    },
    destroy() {
      for (const step of steps) step.destroy()
      material.dispose()
    },
  }
}
