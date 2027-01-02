import { clamp } from '@automataframework/core'
import type { RenderOwner } from '@automataframework/core/render'
import type { Texture } from 'three/webgpu'
import { baseColour, type Material } from '../materials/material.ts'
import { materialLibrary } from '../material-draw/library.ts'
import { stockMaterial } from '../look/stock.ts'
import type { decalPool } from './pool.ts'

export function decalRows(
  owner: RenderOwner,
  pool: ReturnType<typeof decalPool>,
  files?: Readonly<Record<string, Material>>,
) {
  const { renderer } = owner
  const width = Math.min(64, pool.size * 4)
  const height = Math.ceil((pool.size * 4) / width)
  const picture = owner.texture('decal rows', {
    width,
    height,
    format: 'rgba32float',
    filter: 'nearest',
    use: ['read'],
  })
  renderer.initTexture(picture.texture)
  const backend = renderer.backend as unknown as {
    device: GPUDevice
    get(texture: Texture): { texture: GPUTexture; textureGPU: WebGLTexture }
  }
  const target = backend.get(picture.texture)
  const gl = owner.gpu.api === 'webgl2' ? (renderer.getContext() as unknown as WebGL2RenderingContext) : undefined
  const colours = new Map<string, number>()
  const { values, materials } = pool
  let previous: WebGLTexture | null | undefined
  function upload(index: number) {
    const id = materials[index]!
    let colour = colours.get(id)
    if (colour === undefined) {
      const file = files?.[id] ?? materialLibrary.get(owner.programs)?.get(id)?.material ?? stockMaterial(id)
      // Three linear bytes fit exactly in the material word of an RGBA32F row.
      colour = 0
      for (const channel of baseColour(file)) colour = colour * 256 + Math.round(clamp(channel, 0, 1) * 255)
      if (colours.size < pool.size) colours.set(id, colour)
    }
    const offset = index * 16
    values[offset + 12] = colour
    const x = (index * 4) % width,
      y = Math.floor((index * 4) / width)
    if (gl) {
      if (previous === undefined) {
        previous = gl.getParameter(gl.TEXTURE_BINDING_2D)
        gl.bindTexture(gl.TEXTURE_2D, target.textureGPU)
      }
      gl.texSubImage2D(gl.TEXTURE_2D, 0, x, y, 4, 1, gl.RGBA, gl.FLOAT, values, offset)
    } else
      backend.device.queue.writeTexture(
        { texture: target.texture, origin: { x, y } },
        values.buffer,
        { offset: offset * 4 },
        [4, 1],
      )
  }
  pool.refresh()
  return {
    picture,
    flush(milliseconds: number) {
      try {
        pool.flush(milliseconds, upload)
      } finally {
        if (gl && previous !== undefined) {
          gl.bindTexture(gl.TEXTURE_2D, previous)
          previous = undefined
        }
      }
    },
  }
}
