import { modernMesh } from '../../shaders/modern/figures/figure.ts'
import { modernSplat } from '../../shaders/modern/figures/splat.ts'
import { modernScene, modernPond } from '../../shaders/modern/forward/scene.ts'
import { Scene, Mesh } from 'three/webgpu'
import { setInputs, type RenderOwner } from '@automataframework/core/render'
import { surfaceCache, type Surface } from '../../render-graph/geometry/surfaces.ts'
import { modernNodes } from '../../render-graph/modern/nodes.ts'
import type { BuiltScene3D, PassSettings3D } from '../../index.ts'
import type { ModernSettings3D } from '../materials/settings.ts'
import { clipTransform } from '../../figure-draw/render/geometry.ts'
import { figures3D } from '../figures/splats.ts'
import { cameraFrame3D } from '../post/frame.ts'
import { lights3D } from '../lights/lights.ts'
import { pointView3D } from '../lights/matrices.ts'
import { poseHistory3D } from '../pbr/history.ts'
import { intersects3D } from '../lights/bounds.ts'
import { skyCubes3D } from '../sky/cube.ts'
import { skyClear3D } from '../sky/sky.ts'
import { sceneCommands3D, updatePond3D } from '../surface/scene.ts'
import { neutral3D } from '../baked-light/atlas.ts'
import { probeBinding3D, irradianceVolume3D } from '../baked-light/field.ts'
import type { Command3D } from '../pbr/vertices.ts'

export const sources = [modernScene, modernMesh, modernSplat, modernPond] as const

// An absent normal map must leave the interpolated normal unchanged.
const flatNormal = { width: 1, height: 1, bytes: new Uint8Array([128, 128, 255, 255]) }

// Geometry and uploaded materials belong to the scene. A change in resolution replaces only the view targets.
export function physicalAssets(
  owner: RenderOwner,
  passes: PassSettings3D,
  settings: ModernSettings3D,
  scene: BuiltScene3D | null,
) {
  const field = settings.lightField && irradianceVolume3D(settings.lightField, passes.lightFieldCoefficients)
  const figure = figures3D(settings, settings.bindProbes ?? probeBinding3D(field))
  const meshes: Command3D[] = sceneCommands3D(scene?.meshes ?? [], settings, neutral3D, !passes.refraction)
  return { cache: surfaceCache(owner, true), figure, meshes }
}

export function physicalNodes(
  owner: RenderOwner,
  passes: PassSettings3D,
  settings: ModernSettings3D,
  scene: BuiltScene3D | null,
  library = false,
  assets?: ReturnType<typeof physicalAssets>,
) {
  const { width, height } = owner.targets
  const { cache, figure, meshes } = assets ?? physicalAssets(owner, passes, settings, scene)
  const { hdr, shadowCascades, skyCubeSize } = passes
  const lighting = lights3D(passes, settings)
  const cube = skyCubes3D({})
  const sky = owner.texture('sky', {
    width: skyCubeSize,
    height: 6 * skyCubeSize,
    format: 'rgba8unorm',
    filter: 'linear',
    mipLevels: Math.log2(skyCubeSize) + 1,
    use: ['read'],
  })
  function upload(sun: typeof lighting.sun) {
    const { faces, levels } = cube(skyCubeSize, sun)
    for (let mipLevel = 0; mipLevel < levels; mipLevel++) {
      const row = faces.slice(mipLevel * 6, mipLevel * 6 + 6)
      const size = row[0]!.pixels.length
      const pixels = new Uint8Array(size * 6)
      row.forEach(({ pixels: face }, i) => pixels.set(face, i * size))
      sky.write(pixels, { mipLevel })
    }
  }
  upload(lighting.sun)
  const camera = cameraFrame3D(settings, hdr, width, height)
  const history = poseHistory3D()
  let previous: Float32Array | undefined
  const film = new Float32Array(64)
  const shadowViews = Array.from({ length: shadowCascades + lighting.slots.length * 6 }, () => new Float32Array(16))
  const surfaces: Surface[] = []
  const transparent = new Scene()
  const clear: [number, number, number, number] = [0, 0, 0, 1]
  const nodes = modernNodes(
    owner,
    passes,
    {
      film,
      lights: lighting.data,
      shadowViews,
      surfaces,
      transparent,
      clear,
      dynamic: true,
      casters(index, layer) {
        const command = meshes[index]
        if (!command) return true
        if (command.decal || command.data[22] || command.data[24]) return false
        const light = lighting.slots[Math.floor((layer - shadowCascades) / 6)]
        return !light || intersects3D(command, light)
      },
    },
    library,
  )
  const accumulated =
    passes.antiAliasing === 'temporal' ? 'resolved' : passes.ambientOcclusion !== 'off' ? 'occlusion' : undefined
  const first = nodes[0]!
  const refresh = first.update
  const close = first.destroy
  first.update = (frame) => {
    const {
      draws,
      camera: { position3D: eye },
    } = frame
    const { projection, data: values } = camera(draws.projection, eye)
    film.set(values)
    // A new run can reuse the graph after the owner has discarded its previous pictures.
    if (accumulated && !owner.targets.previous(accumulated)) film[25] = 0
    Object.assign(clear, skyClear3D(values, hdr))
    const cascades = lighting.update(eye, upload)
    shadowViews.forEach((matrix, index) => {
      const slot = index - shadowCascades
      matrix.set(
        clipTransform(
          cascades[index] ?? pointView3D(lighting.slots[Math.floor(slot / 6)]!, slot % 6),
          owner.renderer.coordinateSystem,
        ),
      )
    })
    const remember = history()
    transparent.clear()
    surfaces.length = 0
    function submit(command: Command3D) {
      const { data } = command
      data.set(clipTransform(projection, owner.renderer.coordinateSystem))
      if (command.atlas && data[24]) updatePond3D(data, film)
      data.set([eye.x, eye.y, eye.z], 36)
      data.set(previous ?? draws.projection, 96)
      if (command.rows && hdr) command.prior = remember(data, command.rows)
      const surface = cache.bind(command)
      const { inputs, geometry, source } = surface
      Object.assign(inputs, {
        sky,
        atlas: cache.picture(command.atlas),
        bumps: cache.picture(command.normal ?? flatNormal),
        grid: cache.picture(),
        previousAO: cache.picture(),
      })
      if (!command.blend) {
        surfaces.push(surface)
        return
      }
      const program = owner.programs.program(
        source,
        { features: hdr ? ['HDR'] : [], parameters: { lights: passes.lights } },
        { blend: 'over' },
      )
      const mesh = new Mesh(geometry, program.material)
      mesh.frustumCulled = false
      mesh.renderOrder = transparent.children.length
      const bindings: Record<string, import('@automataframework/core/render').InputValue> = {
        ...inputs,
        lights: lighting.data,
        film,
        shadows: owner.targets.get('shadows'),
        ...(passes.clusteredLights && { grid: owner.targets.get('grid') }),
      }
      setInputs(mesh, Object.fromEntries(program.inputs.map(({ name }) => [name, bindings[name]!])))
      transparent.add(mesh)
    }
    scene?.meshes.forEach(({ owner: id }, i) => (meshes[i]!.data[39] = scene.opacity?.(id) ?? 1))
    for (const mesh of meshes) submit(mesh)
    for (const batch of draws.solid.draws) submit(figure(batch, draws, width, height))
    for (const group of draws.faded)
      for (const batch of group.draws) submit(figure(batch, draws, width, height, group.weight))
    previous = draws.projection.slice()
    refresh?.(frame)
  }
  first.destroy = () => {
    close?.()
    sky.destroy()
    if (!assets) cache.destroy()
  }
  return nodes
}
