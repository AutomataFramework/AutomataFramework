import { passPipelines } from './passes/draw.ts'
import { spriteShaders } from '../sprites/shader.ts'
import { contentValue, shader, type OpenStage, type ShaderFile } from '@automataframework/core'
import type { RenderOwner, ShaderSource, GpuTexture, InputValue } from '@automataframework/core/render'
import { attachment } from '../geometry/attachment.ts'
import { material as sceneMaterial, type Material } from '../materials/material.ts'
import { instanceShader } from './fields.ts'
import { parameters } from './parameters.ts'

export type Custom = ReturnType<typeof instanceShader> & { inputs: Record<string, InputValue> }
type Entry = { material: Material; custom?: Custom }
export const materialLibrary = attachment<RenderOwner['programs'], Map<string, Entry>>()

export const warmMaterials = (
  owner: RenderOwner,
  sources: readonly ShaderSource[],
  builtin: Parameters<typeof passPipelines>[3],
) => passPipelines(owner, materialLibrary.get(owner.programs), sources, builtin)

export async function loadMaterials(
  owner: RenderOwner,
  options: Pick<Parameters<OpenStage>[0], 'manifest' | 'read'>,
  sources: readonly ShaderSource[],
) {
  const { manifest, read } = options
  if (!manifest.content.some((entry) => entry.kind === 'material3D' || entry.kind === 'shader')) return
  const materials = new Map<string, Entry>()
  materialLibrary.set(owner.programs, materials)
  const definitions = new Map<string, Material>()
  const files = new Map<string, ShaderFile>()
  const pictures: Record<string, GpuTexture> = {}
  async function image(id: string) {
    const asset = manifest.assets.find((item) => item.id === id)
    if (!asset) throw Error('Missing shader image "' + id + '".')
    const bitmap = await createImageBitmap(await read(asset.path), { colorSpaceConversion: 'none' })
    try {
      const picture = owner.texture(id, {
        format: 'rgba8unorm',
        width: bitmap.width,
        height: bitmap.height,
        use: ['read'],
      })
      picture.write(bitmap)
      owner.renderer.initTexture(picture.texture)
      pictures[id] = picture
    } finally {
      bitmap.close()
    }
  }
  await Promise.all(
    manifest.content.map(async (entry) => {
      if (entry.kind !== 'material3D' && entry.kind !== 'shader') return
      const data = JSON.parse(await (await read(entry.path)).text())
      if (entry.kind === 'shader') files.set(entry.id, contentValue(shader, data))
      else {
        const material = contentValue(sceneMaterial, data)
        definitions.set(entry.id, material)
        materials.set(material.id, { material })
      }
    }),
  )
  if (files.size) spriteShaders.set(owner.programs, { files, sources, programs: new Map() })
  const shaders = new Map<string, ReturnType<typeof instanceShader>>()
  const images = new Set<string>()
  for (const { material } of materials.values()) {
    if (!material.shader) continue
    const file = files.get(material.shader)
    const source = sources.find((item) => item.name === file?.source)
    if (!file || file.use !== 'material' || !source) throw Error('Missing material shader "' + material.shader + '".')
    if (!shaders.has(file.id)) shaders.set(file.id, instanceShader(file, source))
    for (const field of file.fields)
      if (field.type === 'image') images.add(String(material.params?.[field.id] ?? field.start))
  }
  await Promise.all([...images].map(image))
  for (const entry of materials.values()) {
    const { material } = entry
    if (!material.shader) continue
    const file = files.get(material.shader)!
    entry.custom = { ...shaders.get(file.id)!, inputs: parameters(file, { material, pictures }) }
  }
  if (shaders.size) owner.programs.add([...shaders.values()].map((item) => item.shader))
  return definitions
}
