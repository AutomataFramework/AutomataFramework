import { bakedSkySource } from '../../render-graph/surfaces/baked-sky.ts'
import { surfaceFinish, surfaceFinishes } from '../../render-graph/geometry/layers.ts'
import { scene as scene3D, decal as decal3D } from '../../shaders/forward/retro.ts'
import { orderedCards } from '../../render-graph/order/pass.ts'
import { mapRows } from '../../shaders/shared/layout.ts'
import { compareSprites, spriteBatch } from '../../sprites/batch.ts'
import { retroSceneOffset } from '../../shaders/retro/scene/layout.ts'
import { atmosphereOffset } from '../../shaders/retro/light/layout.ts'
import type { Material } from '../../materials/material.ts'
import type { BuiltMesh, TextureSource, Shot, DrawList, FadedFrame } from '../../index.ts'
import { dot, subtract3D, type Vector3D } from '@automataframework/core'
import { air3D, emission3D } from '../light/atmosphere.ts'
import { type RetroSettings } from '../../look-engine/grid/settings.ts'
import { paneRegion3D } from '../../surfaces/world.ts'
import { stockMaterial } from '../../look/stock.ts'
import { retroSurface } from '../materials/resources.ts'
import { uniforms3D, type Command3D } from '../scene/scene.ts'
import { figures3D } from './splats.ts'
import { origin3D } from '../../figure-draw/render/shared.ts'

export function farToNear3D<Item extends { centre: Vector3D }>(items: Item[], shot: Shot) {
  const forward = subtract3D(shot.target3D, shot.position3D)
  return items.toSorted((a, b) => dot(forward, subtract3D(b.centre, a.centre)))
}
export function prepareMaterial3D(
  mesh: BuiltMesh,
  file?: Material,
  pictures?: Readonly<Record<string, TextureSource>>,
  baked?: Command3D['baked'],
  files?: import('../../index.ts').BuiltScene['surfaces'],
) {
  file ??= { ...stockMaterial(mesh.material), maps: {} }
  const surface = retroSurface(mesh, file, pictures)
  if (file.layers?.length || file.weather) surfaceFinishes.set(surface.vertices, surfaceFinish(file, mesh, files))
  return {
    owner: mesh.owner,
    probePivot: !!mesh.probePivot3D,
    bakedSky: bakedSkySource(mesh, !!baked),
    baked,
    ...surface,
    alpha: file.opacity,
    glowRegion: surface.material.glow || surface.material.transparent ? paneRegion3D(mesh.uv) : undefined,
  }
}
type Surface = ReturnType<typeof prepareMaterial3D>
export function passes3D(surfaces: Surface[], settings: RetroSettings, opacityOf?: RetroSettings['opacity']) {
  const figure = figures3D(settings)
  return (frame: DrawList, shot: Shot, width: number, height: number, submit: (command: Command3D) => void) => {
    const air = air3D(settings.atmosphere, shot.position3D)
    function applyAir(command: Command3D) {
      command.nearest = settings.textureFilter === 'nearest'
      const eye = command.batch && spriteBatch.get(command.batch)?.items[0]?.stageEye
      const atmosphere = eye && eye !== shot.position3D ? air3D(settings.atmosphere, eye) : air
      command.data.set(atmosphere, atmosphereOffset.eye)
      command.data[atmosphereOffset.lowSun] = Number((settings.atmosphere.lowSun ?? 0) > 0)
    }
    function draw(command: Command3D) {
      applyAir(command)
      submit(command)
    }
    const decals: Command3D[] = []
    const clear: { centre: Vector3D; command: Command3D }[] = []
    for (const surface of surfaces) {
      const { vertices, material, name, centre, glowRegion, owner } = surface
      const opacity = settings.opacity?.(owner) ?? opacityOf?.(owner) ?? 1
      if (opacity <= 0) continue
      const data = uniforms3D()
      data.set(frame.projection)
      if (name?.startsWith('decal-')) {
        const image = settings.textures?.[name.slice(6)] ?? settings.textures?.[name]
        if (image) {
          data.set(settings.atmosphere.daylight ?? [1, 1, 1], retroSceneOffset.daylight)
          data[retroSceneOffset.opacity] = opacity
          decals.push({ shader: decal3D, vertices, image, data, blend: true })
        }
        continue
      }
      const override = name && settings.textures?.[name]
      const maps = override ? undefined : surface.maps
      const image = override || maps?.image
      maps?.pack(data)
      const alpha = settings.ditherFades ? 1 : opacity
      data[atmosphereOffset.ditherFade] = settings.ditherFades ? 1 - opacity : 0
      data.set([...material.colour, surface.alpha * alpha], retroSceneOffset.colour)
      data.set(
        [material.roughness, material.bump, emission3D(material.glow, settings.atmosphere), Number(!!maps || !!image)],
        retroSceneOffset.finish,
      )
      data.set(settings.atmosphere.daylight ?? [1, 1, 1], retroSceneOffset.daylight)
      data[retroSceneOffset.probePivot] = Number(surface.probePivot)
      data[mapRows.transmission.x] = 1 - surface.alpha
      data.set(settings.atmosphere.sky.top, retroSceneOffset.skyTop)
      if (surface.bakedSky) {
        data.set(settings.atmosphere.sky.horizon, retroSceneOffset.skyHorizon)
        data.set(settings.atmosphere.sky.ground, retroSceneOffset.skyGround)
      }
      data[retroSceneOffset.metallic] = material.metallic
      if (glowRegion) data.set(glowRegion, retroSceneOffset.glowRegion)
      if (material.glow) {
        // Emissive panels use the bump slot for the amount of reflected daylight.
        data[retroSceneOffset.emissiveReflection] = settings.atmosphere.emissiveReflection ?? 1
      }
      const blend = material.transparent || alpha < 1
      const command = {
        shader: scene3D,
        vertices,
        image,
        maps,
        data,
        blend,
        baked: surface.baked,
        bakedSky: surface.bakedSky,
      }
      if (command.blend) clear.push({ centre, command })
      else draw(command)
    }
    for (const batch of frame.solid.draws) draw(figure(batch, frame, width, height))
    return {
      late(send: typeof draw) {
        if (!frame.late) return
        for (const batch of orderedCards(frame.late, shot.position3D)) {
          const command = figure(batch, frame, width, height, batch.opacity, true)
          applyAir(command)
          send(command)
        }
      },
      drawFaded(objects: FadedFrame) {
        for (const object of objects)
          for (const batch of object.draws)
            clear.push({
              centre: origin3D(frame.projection, batch),
              command: figure(batch, frame, width, height, object.weight),
            })
      },
      finish(transparent: typeof draw) {
        for (const command of decals) {
          applyAir(command)
          transparent(command)
        }
        const ordered = farToNear3D(clear, shot)
        ordered.sort((a, b) => compareSprites(a.command.batch, b.command.batch))
        for (const { command } of ordered) {
          applyAir(command)
          transparent(command)
        }
      },
    }
  }
}
