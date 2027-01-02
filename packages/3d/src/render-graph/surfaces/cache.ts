import { sceneRows } from '../../shaders/retro/scene/layout.ts'
import { surfaceFinishes } from '../geometry/layers.ts'
import { materialLibrary } from '../../material-draw/library.ts'
import { bindLobes } from './lobes.ts'
import { attachment } from '../../geometry/attachment.ts'
import { mesh as meshShader, scene as sceneShader } from '../../shaders/forward/family.ts'
import { passOf } from '../../material-draw/passes/chain.ts'
import { bindPass } from '../../material-draw/passes/draw.ts'
import { detailMask } from '../../detail-levels/blend.ts'
import { cardLayer } from '../../figure-draw/parts/cards.ts'
import { bufferKey, liveBuffers } from '../../figure-draw/parts/buffers.ts'
import { bindSheet, drawnCloth, figureShaders } from '../../figure-draw/deform/bind.ts'
import { splatTransition } from '../../figure-draw/splats/split.ts'
import { splatBuffers, splatBlend } from '../../figure-draw/splats/buffers.ts'
import { spritePool } from '../../sprites/pool.ts'
import { spriteShader } from '../../sprites/shader.ts'
import { spriteBatch, spriteInputs } from '../../sprites/batch.ts'
import { figureOffset } from '../../shaders/shared/layout.ts'
import { derived, dispose, keeper3D, own, type Lifetime } from '../../geometry/lifetime.ts'
import { mip3D } from '../../draw/load/mips.ts'
import {
  programGeometry,
  type RenderOwner,
  type GpuTexture,
  type InputValue,
  type ShaderSource,
} from '@automataframework/core/render'
import { srgbToLinear } from '@automataframework/core'
import { paintedVertices } from '../../geometry/vertex-colour.ts'
import { cornerVertices, type BakedSurface } from '../geometry/maps.ts'
import { BufferAttribute, type BufferGeometry } from 'three/webgpu'
import { batchStencil, geometryFor, instanceGeometry } from '../../figure-draw/render/geometry.ts'
import type { Batch, TextureSource } from '../../geometry/batches.ts'
import { poseUniforms } from '../../figure-draw/render/poses.ts'
import { textureWrap } from '../../draw/load/wrapping.ts'

type Command = {
  baked?: BakedSurface | undefined
  shader: ShaderSource
  vertices: Float32Array
  batch?: Batch
  data: Float32Array
  image?: TextureSource | undefined
  maps?: ReturnType<typeof import('../geometry/maps.ts').surfaceMaps>
  rows?: Float32Array
  prior?: Float32Array
  nearest?: boolean
  unlit?: boolean
}
export type Surface = ReturnType<typeof bindPass> & {
  rigid?: Float32Array | undefined
  linked: boolean
  fixed?: boolean
  shadowOnly?: Batch['geometry']['shadowOnly']
  stencil?: import('../../materials/material.ts').StencilState | undefined
  geometry: BufferGeometry
  shadowGeometry?: BufferGeometry
  id: number
  inputs: Record<string, InputValue>
  features?: string[]
}
export function clearState({ features, stencil }: Surface) {
  return features?.includes('SORTED') ? splatBlend : { blend: 'over' as const, ...(stencil && { stencil }) }
}
export const plantedGeometry = attachment<Batch, BufferGeometry>()

export function surfaceCache(
  owner: RenderOwner,
  physical: boolean,
  files?: import('../../built-scene/types.ts').BuiltScene['surfaces'],
) {
  const live = liveBuffers()
  const sprites = spritePool(owner)
  const lifetime = keeper3D(() => {})
  const shader = figureShaders(owner.programs ?? owner, owner, lifetime)
  const pictures = new Map<object, GpuTexture>()
  const atlases = new Map<object, GpuTexture>()
  const nearestMips = new Map<object, GpuTexture>()
  const points = new Map<object, GpuTexture>()
  const meshes = new Map<object, { geometry: BufferGeometry; details?: GpuTexture }>()
  const transient: BufferGeometry[] = []
  const white = { width: 1, height: 1, bytes: new Uint8Array(4).fill(255) }
  const zero = new Float32Array(4)
  function picture(value = white as TextureSource, nearest = false, mipmapped = false) {
    const cache = nearest ? (mipmapped ? nearestMips : points) : pictures
    return upload(value, cache, nearest, mipmapped)
  }
  function lightmap(atlas?: TextureSource) {
    return atlas ? upload(atlas, atlases, false, true) : picture()
  }
  function upload(value: TextureSource, cache: Map<object, GpuTexture>, nearest: boolean, mipmapped: boolean) {
    let found = cache.get(value)
    if (!found) {
      const { width, height, bytes, wrapS, wrapT } = value
      const mipLevels = nearest && !mipmapped ? 1 : 1 + Math.floor(Math.log2(Math.max(width, height)))
      found = owner.texture('picture', {
        width,
        height,
        mipLevels,
        format: 'rgba8unorm',
        filter: nearest ? 'nearest' : 'linear',
        wrapS: cache === atlases ? 'clamp' : textureWrap(wrapS),
        wrapT: cache === atlases ? 'clamp' : textureWrap(wrapT),
        use: ['read'],
      })
      found.write(bytes)
      let image = value
      for (let mipLevel = 1; mipLevel < mipLevels; mipLevel++) {
        image = mip3D(image)
        found.write(image.bytes, { mipLevel })
      }
      lifetime.keep(
        found,
        0,
        (texture) => {
          texture.destroy()
          cache.delete(value)
        },
        value,
      )
      cache.set(value, found)
    }
    return found
  }
  function records(values: Float32Array = zero, refresh = false) {
    let found = pictures.get(values)
    const width = Math.min(owner.gpu.limits.maxTextureSize, values.length / 4)
    const height = Math.ceil(values.length / (width * 4))
    if (!found) {
      found = owner.texture('records', { width, height, format: 'rgba32float', filter: 'nearest', use: ['read'] })
      lifetime.keep(
        found,
        0,
        (texture) => {
          texture.destroy()
          pictures.delete(values)
        },
        values,
      )
      pictures.set(values, found)
    } else if (!refresh) return found
    const pixels = new Float32Array(width * height * 4)
    pixels.set(values)
    found.write(pixels)
    return found
  }
  const paintRows = new WeakMap<object, { source: Uint8Array; values: Float32Array; release: () => void }>()
  function paintedRecords(key: object, paint: Uint8Array) {
    const previous = paintRows.get(key)
    if (previous?.source === paint) return records(previous.values)
    let rows = previous
    const length = (paint.length / 3) * 4
    if (!rows || rows.values.length < length) {
      rows?.release()
      const resources: Lifetime = new Set()
      const values = own(resources, new Float32Array(length))
      const release = lifetime.track(() => {
        dispose(resources)
        paintRows.delete(key)
      }, key)
      rows = { source: paint, values, release }
      paintRows.set(key, rows)
    }
    rows.source = paint
    for (let i = 0; i < paint.length; i += 3) rows.values.set(paint.subarray(i, i + 3), (i / 3) * 4)
    return records(rows.values, true)
  }
  const buffers = splatBuffers(records, physical)
  function build({ batch, vertices, unlit, baked }: Command) {
    if (batch) {
      const splat = batch.geometry.program?.pass === 'splat'
      const geometry = geometryFor(batch.geometry, splat, true)
      // Mesh tint is a linear multiplier. Splat pigment is stored in display space.
      if (physical && splat) {
        const tint = geometry.getAttribute('tint')
        for (let i = 0; i < tint.count; i++)
          tint.setXYZ(i, srgbToLinear(tint.getX(i)), srgbToLinear(tint.getY(i)), srgbToLinear(tint.getZ(i)))
      }
      return { geometry }
    }
    if (unlit)
      return {
        geometry: programGeometry('splat', {
          centre: Array((vertices.length / 4) * 3).fill(0),
          tint: Array.from(vertices),
        }),
      }
    const count = vertices.length / 17
    const column = (offset: number, size: number) =>
      Array.from({ length: count * size }, (_, i) => vertices[Math.floor(i / size) * 17 + offset + (i % size)]!)
    const geometry = programGeometry('mesh', {
      position: column(0, 3),
      normal: column(3, 3),
      coordinates: column(9, 2),
      tint: column(11, 3),
    })
    const weights = surfaceFinishes.get(vertices)?.vertex
    if (weights) geometry.setAttribute('layerWeight', new BufferAttribute(weights, 1))
    const corners = cornerVertices.get(vertices)
    if (corners)
      geometry.setAttribute(
        'cornerOcclusion',
        new BufferAttribute(
          Float32Array.from(corners, (value) => value / 255),
          1,
        ),
      )
    const extra = derived(vertices, new Float32Array(count * 8))
    for (let i = 0; i < count; i++) {
      const v = vertices.subarray(i * 17, i * 17 + 17)
      extra.set(v.subarray(6, 9), i * 8)
      if (physical) extra.set([v[11]!, v[13]!, v[14]!, v[15]!, v[12]!], i * 8 + 3)
      else {
        extra.set(v.subarray(14, 17), i * 8 + 4)
        if (baked) {
          extra[i * 8 + 3] = baked.coordinates[i * 2]!
          extra[i * 8 + 7] = baked.coordinates[i * 2 + 1]!
        }
      }
    }
    return { geometry, details: records(extra) }
  }
  function bind(command: Command, wind = false, lobes = false): Surface {
    const { vertices, shader: source, data, batch, rows, prior } = command
    const cloth = batch && drawnCloth(batch)
    const features: string[] = []
    if (wind && batch && cloth && cardLayer.get(batch.geometry) && source.features.includes('WIND'))
      features.push('WIND')
    if (batch?.shading === 'unlit') features.push('UNLIT')
    if (batch && cardLayer.get(batch.geometry)?.afterFinish) features.push('CARD')
    let mesh = meshes.get(vertices)
    const indexed = batch && buffers.bind(batch, features)
    if (indexed) mesh = indexed
    const cards = batch && spriteBatch.get(batch)
    const plants = batch && plantedGeometry.get(batch)
    if (plants) {
      features.push('INSTANCES', 'WIND')
      mesh = { geometry: plants }
    } else if (cards) {
      if (!physical && cards.items[0]?.stageEye) features.push('ORTHOGRAPHIC')
      if (!cards.nearest) features.push('LINEAR')
      if (cards.items[0]!.radial && source.features.includes('RADIAL')) features.push('RADIAL')
      mesh = { geometry: sprites.geometry(cards, physical && batch?.shading === 'unlit') }
    } else if (batch?.instances) {
      features.push('INSTANCES')
      const recordsForBoxes = batch.instances
      const computed = instanceGeometry.get(recordsForBoxes)
      const display = physical && batch.shading === 'unlit'
      const instances = display
        ? recordsForBoxes.map((value, index) => (index % 16 >= 12 && index % 16 < 15 ? srgbToLinear(value) : value))
        : recordsForBoxes
      mesh = { geometry: computed ?? geometryFor(batch.geometry, false, true, instances) }
      if (!computed) transient.push(mesh.geometry)
    }
    const held =
      batch &&
      !indexed &&
      live(
        batch.geometry,
        () => build(command).geometry,
        (key, release) => lifetime.keep(key, 0, release, key),
      )
    if (held) mesh = { geometry: held }
    else if (!mesh || (!indexed && batch?.geometry.live?.dirty)) {
      if (!mesh)
        lifetime.keep(
          vertices,
          0,
          (key) => {
            meshes.get(key)?.geometry.dispose()
            meshes.delete(key)
          },
          vertices,
        )
      mesh?.geometry.dispose()
      mesh = build(command)
      meshes.set(vertices, mesh)
      if (batch?.geometry.live) batch.geometry.live.dirty = false
    }
    const inputs: Record<string, InputValue> = {
      ...indexed?.inputs,
      draw: data,
      picture:
        cards?.items[0]!.card?.image.target ??
        picture(command.image, cards?.nearest ?? command.nearest, !!command.maps),
    }
    if (batch?.geometry.program?.pass === 'splat') inputs.splatTransition = splatTransition(batch)
    const mask = batch && detailMask.get(batch)
    if (mask) {
      inputs.detailMask = mask
      features.push('DETAIL_MASK')
    }
    if (command.maps || source.inputs.some(({ name }) => name === 'roughnessMap')) {
      inputs.roughnessMap = picture(command.maps?.roughnessMap, command.nearest, true)
      inputs.bumps = picture(command.maps?.normal, command.nearest, true)
    }
    const finish = surfaceFinishes.get(vertices)
    if (finish?.values) {
      features.push('SURFACE_LAYERS')
      if (physical) inputs.layerValues = finish.values
      else data.set(finish.values, sceneRows.layers.x)
      if (finish.vertex) features.push('VERTEX_MASK')
      finish.masks.forEach((image, slot) => {
        if (!physical || !image) return
        features.push('LAYER_MAP_' + slot)
        inputs['layerMask' + slot] = picture(image, false, true)
      })
    }
    if (finish?.weather) {
      features.push('WEATHERING')
      inputs.weatherAmounts = finish.weather
    }
    if (physical && lobes && source.features.includes('MATERIAL_LOBES') && !features.includes('UNLIT')) {
      const entry =
        batch &&
        (passOf.get(batch)?.entry ??
          (batch.material ? materialLibrary.get(owner.programs)?.get(batch.material) : undefined))
      const material = batch?.material ? files?.materials[batch.material] : finish?.file
      bindLobes(entry?.material ?? material, features, inputs)
    }
    if (command.maps) {
      const { parallax, detail, triplanar, broken } = command.maps
      if (parallax && source.features.includes('PARALLAX')) {
        features.push('PARALLAX')
        inputs.heightMap = picture(parallax.image, false, true)
        inputs.relief = [parallax.scale, parallax.steps]
      }
      if (detail && source.features.includes('DETAIL_MAP')) {
        features.push('DETAIL_MAP')
        inputs.detailMap = picture(detail.image, false, true)
        inputs.detailSize = detail.size
      }
      if (triplanar && source.features.includes('TRIPLANAR')) features.push('TRIPLANAR')
      if (broken && source.features.includes('BROKEN_TILING')) features.push('BROKEN_TILING')
    }
    if (cards) {
      Object.assign(inputs, spriteInputs(cards, picture))
      const radial = cards.items[0]!.radial
      if (radial)
        Object.assign(inputs, {
          radialMap: radial.strip,
          radialSettings: radial.settings,
          radialFilter: radial.filter,
          cardPlane: cards.layer,
        })
    }
    if (mesh.geometry.hasAttribute('cornerOcclusion') && source.features.includes('CORNER_OCCLUSION'))
      features.push('CORNER_OCCLUSION')
    if (command.baked) {
      features.push('BAKED_LIGHTMAP')
      if (command.baked.bicubic) features.push('BICUBIC_LIGHTMAP')
      inputs.bakedAtlas = lightmap(command.baked.atlas)
    }
    if (mesh.details) inputs.details = mesh.details
    const paint = paintedVertices.get(vertices)
    if (paint && batch && source.features.includes('PAINTED_LIGHT') && !features.includes('UNLIT'))
      features.push('PAINTED_LIGHT')
    if (paint) inputs.painted = paintedRecords(held && batch ? bufferKey.get(batch.geometry)! : vertices, paint)
    if (rows) {
      inputs.boneRows = poseUniforms(rows, batch)
      inputs.priorRows = prior ? poseUniforms(prior) : inputs.boneRows
      inputs.cloth = records(cloth?.attributes)
      inputs.offsets = records(cloth?.offsets, !!cloth)
    }
    const bound = cards
      ? spriteShader(owner, cards, source, inputs, picture)
      : batch
        ? shader(source, batch, inputs, (dataRows, refresh = true) => records(dataRows, refresh))
        : source
    const rigid = batch
      ? bound === meshShader &&
        !features.includes('WIND') &&
        !batch.joints &&
        !batch.geometry.live &&
        !batch.geometry.skin &&
        !batch.geometry.cutout &&
        !mask &&
        !batchStencil.get(batch)
      : source === sceneShader
    return {
      fixed: !batch,
      rigid: rigid ? vertices : undefined,
      shadowOnly: batch?.geometry.shadowOnly,
      ...(indexed && { castsShadow: false }),
      ...(cards && { castsShadow: cards.castsShadow }),
      geometry: mesh.geometry,
      linked: !!(batch && passOf.get(batch)?.linked),
      ...bindPass(batch, bindSheet(bound, rows, cloth), features, inputs),
      features,
      inputs,
      stencil: batch && batchStencil.get(batch),
      id: command.unlit ? 0 : batch ? data[figureOffset.owner]! : (vertices[16] ?? 0),
    }
  }
  return {
    bind,
    lightmap,
    picture,
    records,
    begin() {
      sprites.begin()
      for (const geometry of transient.splice(0)) geometry.dispose()
    },
    destroy() {
      for (const geometry of transient) geometry.dispose()
      buffers.destroy()
      sprites.destroy()
      lifetime.close()
      meshes.clear()
      pictures.clear()
      atlases.clear()
      points.clear()
      nearestMips.clear()
    },
  }
}
