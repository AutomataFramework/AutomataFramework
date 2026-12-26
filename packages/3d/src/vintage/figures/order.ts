import { compareSprites, spriteBatch } from '../../sprites/batch.ts'
import { vintageSceneOffset } from '../../shaders/vintage/scene/layout.ts'
import { atmosphereOffset } from '../../shaders/vintage/light/layout.ts'
import { baseColour, glow, type Material3D } from '../../materials/material.ts'
import { vintageScene as scene3D, vintageDecal as decal3D } from '../../shaders/vintage/scene/scene.ts'
import type { BuiltMesh3D, Shot3D, DrawList3D, FadedFrame3D } from '../../index.ts'
import { dot3D, subtract3D, type Vector3D } from '@automataframework/core'
import { air3D, emission3D } from '../light/atmosphere.ts'
import { type VintageSettings3D } from '../settings/settings.ts'
import { glowRegion3D, vintageMaterial3D } from '../materials/material.ts'
import { packScene3D } from '../materials/resources.ts'
import { uniforms3D, type Command3D } from '../scene/scene.ts'
import { figures3D } from './splats.ts'
import { origin3D } from '../../figure-draw/render/shared.ts'

export function farToNear3D<Item extends { centre: Vector3D }>(items: Item[], shot: Shot3D) {
  const forward = subtract3D(shot.target3D, shot.position3D)
  return items.toSorted((a, b) => dot3D(forward, subtract3D(b.centre, a.centre)))
}
function vintageSurface(mesh: BuiltMesh3D, file: Material3D) {
  const texture = vintageMaterial3D(file.retro?.texture ?? file.id, mesh.condition)
  return packScene3D(mesh, {
    id: texture.id,
    wear: texture.wear,
    colour: [...baseColour(file, 'vintage')],
    roughness: file.roughness,
    bump: file.normalStrength,
    glow: glow(file),
    transparent: file.opacity < 1,
  })
}
export function prepareSurface3D(mesh: BuiltMesh3D) {
  return prepareMaterial3D(mesh)
}
export function prepareMaterial3D(mesh: BuiltMesh3D, file?: Material3D) {
  const surface = file ? vintageSurface(mesh, file) : packScene3D(mesh)
  return {
    owner: mesh.owner,
    ...surface,
    alpha: file?.opacity ?? (surface.material.transparent ? 0.22 : 1),
    glowRegion: surface.material.glow || surface.material.transparent ? glowRegion3D(mesh.uv) : undefined,
  }
}
type Surface3D = ReturnType<typeof prepareSurface3D>
export function passes3D(surfaces: Surface3D[], settings: VintageSettings3D) {
  const figure = figures3D(settings)
  return (frame: DrawList3D, shot: Shot3D, width: number, height: number, submit: (command: Command3D) => void) => {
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
    for (const { vertices, material, name, centre, glowRegion, owner, alpha: surfaceAlpha } of surfaces) {
      const opacity = settings.opacity?.(owner) ?? 1
      if (opacity <= 0) continue
      const data = uniforms3D()
      data.set(frame.projection)
      if (name?.startsWith('decal-')) {
        const image = settings.textures?.[name.slice(6)] ?? settings.textures?.[name]
        if (image) {
          data.set(settings.atmosphere.daylight ?? [1, 1, 1], vintageSceneOffset.daylight)
          data[vintageSceneOffset.opacity] = opacity
          decals.push({ shader: decal3D, vertices, image, data, blend: true })
        }
        continue
      }
      const image = name ? settings.textures?.[name] : undefined
      const alpha = settings.ditherFades ? 1 : opacity
      data[atmosphereOffset.ditherFade] = settings.ditherFades ? 1 - opacity : 0
      data.set([...material.colour, surfaceAlpha * alpha], vintageSceneOffset.colour)
      data.set(
        [material.roughness, material.bump, emission3D(material.glow, settings.atmosphere), Number(!!image)],
        vintageSceneOffset.finish,
      )
      data.set(settings.atmosphere.daylight ?? [1, 1, 1], vintageSceneOffset.daylight)
      data[vintageSceneOffset.rain] = Number(settings.atmosphere.rain > 0)
      data.set(settings.atmosphere.sky.top, vintageSceneOffset.skyTop)
      if (glowRegion) data.set(glowRegion, vintageSceneOffset.glowRegion)
      if (material.glow) {
        // Emissive panels use the bump slot for the amount of reflected daylight.
        data[vintageSceneOffset.emissiveReflection] = settings.atmosphere.emissiveReflection ?? 1
      }
      const command = { shader: scene3D, vertices, image, data, blend: material.transparent || alpha < 1 }
      if (command.blend) clear.push({ centre, command })
      else draw(command)
    }
    for (const batch of frame.solid.draws) draw(figure(batch, frame, width, height))
    return {
      drawFaded(objects: FadedFrame3D) {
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
