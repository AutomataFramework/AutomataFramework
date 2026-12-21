import type { BuiltMesh3D, Shot3D, DrawList3D, FadedFrame3D } from '@automataframework/3d'
import { dot3D, subtract3D, type Vector3D } from '@automataframework/core'
import { daylight3D, type VintageSettings3D } from '../settings/settings.ts'
import { glowRegion3D } from '../material-shaders/material.ts'
import { packScene3D } from '../geometry/resources.ts'
import { scene3D, uniforms3D, type Command3D } from '../scene-shaders/scene.ts'
import { figures3D } from '../figure-splats/splats.ts'
import { origin3D } from '../figure-shaders/mesh.ts'

export function farToNear3D<Item extends { centre: Vector3D }>(items: Item[], shot: Shot3D) {
  const forward = subtract3D(shot.target3D, shot.position3D)
  return items.toSorted((a, b) => dot3D(forward, subtract3D(b.centre, a.centre)))
}
export function prepareSurface3D(mesh: BuiltMesh3D) {
  const surface = packScene3D(mesh)
  return { ...surface, glowRegion: surface.material.glow ? glowRegion3D(mesh.uv) : undefined }
}
type Surface3D = ReturnType<typeof prepareSurface3D>
export function passes3D(surfaces: Surface3D[], settings: VintageSettings3D) {
  const figure = figures3D(settings)
  return (frame: DrawList3D, shot: Shot3D, width: number, height: number, draw: (command: Command3D) => void) => {
    const clear: { centre: Vector3D; command: Command3D }[] = []
    for (const { vertices, material, name, centre, glowRegion } of surfaces) {
      const data = uniforms3D()
      data.set(frame.projection)
      const image = name ? settings.textures?.[name] : undefined
      data.set([...material.colour, material.transparent ? 0.22 : 1], 16)
      data.set([material.roughness, material.bump, material.glow, Number(!!image)], 20)
      data.set(daylight3D[settings.atmosphere], 24)
      if (glowRegion) data.set(glowRegion, 28)
      const command = { shader: scene3D, vertices, image, data, blend: material.transparent }
      if (material.transparent) clear.push({ centre, command })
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
      finish(begin: () => typeof draw, finish: () => void) {
        if (!clear.length) return
        const transparent = begin()
        for (const { command } of farToNear3D(clear, shot)) transparent(command)
        finish()
      },
    }
  }
}
