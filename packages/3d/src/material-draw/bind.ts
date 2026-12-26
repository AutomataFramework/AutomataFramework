import { floatsPerRow } from '../shaders/shared/layout.ts'
import { materialOffset } from '../shaders/modern/lighting/layout.ts'
import { drawView } from '../shaders/modern/frame/layout.ts'
import { channels } from '../materials/colour.ts'
import { normalize3D, type ShaderFile, type Vector3D } from '@automataframework/core'
import {
  pipelineEntry,
  setInputs,
  type GpuTexture,
  type InputValue,
  type RenderOwner,
  type ShaderProgram,
  type ShaderSource,
} from '@automataframework/core/render'
import type { Mesh } from 'three/webgpu'
import { picture, parameters } from './parameters.ts'
import { materialLibrary } from './library.ts'
import { lightColour, physicalSun, type Light3D } from '../materials/light.ts'
import { baseColour, glow, type Material3D } from '../materials/material.ts'
import { sunDirection, sunRadiance, materialOpacity, materialLength } from '../shaders/material/slots.ts'
import { litSurface } from '../shaders/material/surface.ts'
import { directionalEnergy3D } from '../materials/energy.ts'

type Pictures = Readonly<Record<string, GpuTexture>>
type Surface = {
  material: Material3D
  look: 'vintage' | 'modern'
  sun: Extract<Light3D, { type: 'sun' }>
  eye: Vector3D
  pictures: Pictures
}
function standard(owner: RenderOwner, { material, look, sun, eye, pictures }: Surface) {
  const physical = look === 'modern'
  const {
    values: draw,
    choice: { features },
  } = materialBinding(material, physical)
  const { x, y, z } = normalize3D(sun.direction3D)
  const sky = physicalSun(sun)
  const strength = physical ? sky.power : (sun.retro?.strength ?? sun.lux / 100000)
  draw.set([x, y, z, sky.ambient], sunDirection.x)
  draw.set(
    lightColour(sun, look).map((value) => value * strength),
    sunRadiance.x,
  )
  draw.set([eye.x, eye.y, eye.z], drawView.x)
  const inputs: Record<string, InputValue> = { draw }
  if (material.maps.colour) {
    features.push('PICTURE')
    inputs.picture = picture(pictures, material.maps.colour)
  }
  return { program: owner.programs.program(litSurface, { features }), inputs }
}
export function materialBinder(owner: RenderOwner, sources: readonly ShaderSource[], files: readonly ShaderFile[]) {
  const { programs } = owner
  programs.add(sources)
  const warned = new Set<string>()
  async function custom(file: ShaderFile, surface: Surface) {
    const source = sources.find((item) => item.name === file.source)
    if (!source || file.use !== 'material') throw Error('Unknown material shader "' + file.source + '".')
    const inputs = parameters(file, surface)
    try {
      await programs.build(pipelineEntry(source, { targets: ['rgba8unorm', 'depth24plus'], geometry: 'mesh' }))
    } catch (error) {
      if (!programs.program(source).error) throw error
    }
    return { program: programs.program(source), inputs }
  }
  return async (mesh: Mesh, surface: Surface) => {
    const id = surface.material.shader
    const file = files.find((one) => one.id === id)
    if (id && !file) throw Error('Missing shader file "' + id + '".')
    const chosen = file ? await custom(file, surface) : standard(owner, surface)
    let active: ShaderProgram | undefined
    let fallback: ReturnType<typeof standard> | undefined
    function update() {
      const { error, name } = chosen.program
      const binding = error ? (fallback ??= standard(owner, surface)) : chosen
      if (active === binding.program) return
      if (error && !warned.has(name)) {
        warned.add(name)
        // oxlint-disable-next-line no-console -- one warning per failed studio module on this renderer
        console.warn(error)
      }
      active = binding.program
      mesh.material = active.material
      setInputs(mesh, binding.inputs)
    }
    update()
    return { program: chosen.program, update }
  }
}

export function materialBinding(material: Material3D, physical: boolean, owner?: RenderOwner) {
  const custom = material.shader && owner && materialLibrary.get(owner.programs)?.get(material.id)?.custom
  if (custom) {
    const values: number[] = []
    const textures: Record<string, GpuTexture> = {}
    for (const { name } of custom.shader.inputs) {
      const value = custom.inputs[name]!
      if (typeof value === 'number') values.push(value)
      else if ('texture' in value) textures[name] = value
      else values.push(...Array.from(value))
    }
    return {
      shader: custom.shader,
      choice: { features: [] as string[] },
      instanceUniforms: custom.names,
      values: new Float32Array(values),
      textures,
      solid: true,
    }
  }
  const values = new Float32Array(materialLength * floatsPerRow)
  const look = physical ? 'modern' : 'vintage'
  values.set([...baseColour(material, look), physical ? material.metallic : material.opacity], materialOffset.albedo)
  const features = physical ? ['PHYSICAL'] : []
  if (material.shading === 'unlit') features.push('UNLIT')
  if (material.shading === 'raw') {
    features.push('RAW')
    values.set(channels(material.colour), materialOffset.albedo)
  }
  values[materialOpacity] = material.opacity
  const override = physical ? material.physical : undefined
  const roughness = override?.roughness ?? material.roughness
  values.set(
    [roughness, override?.normalStrength ?? material.normalStrength, override?.emission ?? glow(material)],
    materialOffset.roughness,
  )
  values.set(material.repeat, materialOffset.repeat)
  if (physical) values.set(directionalEnergy3D(roughness), materialOffset.energy)
  return {
    shader: litSurface,
    choice: { features },
    values,
    instanceUniforms: [],
    textures: {},
    solid: physical || material.opacity === 1,
  }
}
