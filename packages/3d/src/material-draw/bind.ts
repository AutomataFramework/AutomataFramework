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
import { channels } from '../materials/colour.ts'
import { lightColour, physicalSun, type Light3D } from '../materials/light.ts'
import { baseColour, glow, type Material3D } from '../materials/material.ts'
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
  const override = physical ? material.physical : undefined
  const { x, y, z } = normalize3D(sun.direction3D)
  const sky = physicalSun(sun)
  const strength = physical ? sky.power : (sun.retro?.strength ?? sun.lux / 100000)
  const draw = new Float32Array(80)
  draw.set([x, y, z, sky.ambient])
  draw.set(
    lightColour(sun, look).map((value) => value * strength),
    4,
  )
  draw.set([...baseColour(material, look), physical ? material.metallic : material.opacity], 16)
  const roughness = override?.roughness ?? material.roughness
  draw.set([roughness, override?.normalStrength ?? material.normalStrength, override?.emission ?? glow(material)], 20)
  draw.set(material.repeat, 25)
  draw.set([eye.x, eye.y, eye.z], 36)
  if (physical) draw.set(directionalEnergy3D(roughness), 40)
  const features = physical ? ['PHYSICAL'] : []
  const inputs: Record<string, InputValue> = { draw }
  if (material.maps.colour) {
    features.push('PICTURE')
    inputs.picture = picture(pictures, material.maps.colour)
  }
  return { program: owner.programs.program(litSurface, { features }), inputs }
}
function picture(pictures: Pictures, name: string) {
  const found = pictures[name]
  if (!found) throw Error('Missing shader image "' + name + '".')
  return found
}
function parameters(shader: ShaderFile, { material, pictures }: Surface) {
  const values: Record<string, InputValue> = {}
  for (const field of shader.fields) {
    const value = material.params?.[field.id] ?? field.start
    if (field.type === 'image' && typeof value === 'string') values[field.id] = picture(pictures, value)
    else if (field.type === 'colour' && typeof value === 'string') values[field.id] = channels(value)
    else if (typeof value === 'number' || Array.isArray(value)) values[field.id] = value
    else throw Error('Invalid shader field "' + field.id + '".')
  }
  return values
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

export function materialBinding(material: Material3D, physical: boolean) {
  const values = new Float32Array(80)
  const look = physical ? 'modern' : 'vintage'
  values.set([...baseColour(material, look), physical ? material.metallic : material.opacity], 16)
  values.set([material.roughness, material.normalStrength, glow(material)], 20)
  values.set(material.repeat, 25)
  if (physical) values.set(directionalEnergy3D(material.roughness), 40)
  return {
    shader: litSurface,
    choice: { features: physical ? ['PHYSICAL'] : [] },
    values,
    textures: {},
    solid: material.opacity === 1,
  }
}
