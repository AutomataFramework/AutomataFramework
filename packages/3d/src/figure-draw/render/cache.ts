import { liveBuffers } from '../parts/buffers.ts'
import { spritePool } from '../../sprites/pool.ts'
import { spriteBatch } from '../../sprites/batch.ts'
import { clamp } from '@automataframework/core'
import type { GpuTexture, RenderOwner } from '@automataframework/core/render'
import type { BufferGeometry } from 'three/webgpu'
import { keeper3D } from '../../geometry/lifetime.ts'
import type { Batch, TextureSource } from '../../geometry/batches.ts'
import { geometryFor, instanceGeometry } from './geometry.ts'
import { textureWrap } from '../../draw/load/wrapping.ts'

const white: TextureSource = { width: 1, height: 1, bytes: new Uint8Array(4).fill(255) }

export function batchCache(owner: RenderOwner) {
  const live = liveBuffers()
  const sprites = spritePool(owner)
  const lifetime = keeper3D(() => {})
  const rigid = new Map<object, BufferGeometry>()
  const skins = new Map<object, BufferGeometry>()
  const instances: BufferGeometry[] = []
  const linear = new Map<TextureSource, GpuTexture>()
  const point = new Map<TextureSource, GpuTexture>()
  const records = new Map<
    Float32Array | number,
    { texture: GpuTexture; pixels: Float32Array<ArrayBuffer>; used: boolean; release: () => void }
  >()
  function geometry(batch: Batch, splat: boolean, skinned: boolean) {
    const { geometry: source, instances: rows } = batch
    const cards = spriteBatch.get(batch)
    if (cards) return sprites.geometry(cards)
    if (rows) {
      const computed = instanceGeometry.get(rows)
      if (computed) return computed
      const result = geometryFor(source, splat, skinned, rows)
      instances.push(result)
      return result
    }
    const held = live(
      source,
      () => geometryFor(source, splat, skinned),
      (key, dispose) => lifetime.keep(key, 0, dispose, key),
    )
    if (held) return held
    const meshes = skinned ? skins : rigid
    // A live edit replaces the packed vertices and releases their derived buffers.
    const key = source.live ? source.vertices : source
    let found = meshes.get(key)
    if (!found) {
      found = geometryFor(source, splat, skinned)
      meshes.set(key, found)
      lifetime.keep(
        found,
        0,
        (mesh) => {
          meshes.delete(key)
          mesh.dispose()
        },
        source.vertices,
      )
    }
    return found
  }
  function pigment(source = white, nearest = false) {
    const pictures = nearest ? point : linear
    let texture = pictures.get(source)
    if (!texture) {
      const { width, height, wrapS, wrapT, bytes } = source
      texture = owner.texture('pigment', {
        width,
        height,
        format: 'rgba8unorm',
        filter: nearest ? 'nearest' : 'linear',
        wrapS: textureWrap(wrapS),
        wrapT: textureWrap(wrapT),
        use: ['read'],
      })
      pictures.set(source, texture)
      lifetime.keep(
        texture,
        0,
        (picture) => {
          pictures.delete(source)
          picture.destroy()
        },
        source,
      )
      texture.write(bytes)
    }
    return texture
  }
  function record(name: 'cloth' | 'offsets' | 'splats', data: Float32Array | number, refresh = false) {
    let held = records.get(data)
    if (!held) {
      const length = typeof data === 'number' ? data : data.length
      const width = clamp(Math.ceil(length / 4), 1, owner.gpu.limits.maxTextureSize)
      const height = Math.max(1, Math.ceil(length / (width * 4)))
      const texture = owner.texture(name, { width, height, format: 'rgba32float', filter: 'nearest', use: ['read'] })
      const pixels = new Float32Array(width * height * 4)
      const release = lifetime.track(
        () => {
          records.delete(data)
          texture.destroy()
        },
        typeof data === 'number' ? undefined : data,
      )
      held = { texture, pixels, used: true, release }
      records.set(data, held)
      if (typeof data !== 'number') pixels.set(data)
      texture.write(pixels)
    } else if ((refresh || name === 'offsets') && typeof data !== 'number') {
      const { pixels, texture } = held
      if (data.some((value, index) => value !== pixels[index])) {
        pixels.set(data)
        texture.write(pixels)
      }
    }
    held.used = true
    return held.texture
  }
  function begin() {
    sprites.begin()
    for (const mesh of instances) mesh.dispose()
    instances.length = 0
  }
  return {
    begin,
    geometry,
    pigment,
    lifetime,
    record,
    finish() {
      for (const held of records.values()) {
        if (!held.used) held.release()
        else held.used = false
      }
    },
    destroy() {
      begin()
      sprites.destroy()
      lifetime.close()
    },
  }
}
