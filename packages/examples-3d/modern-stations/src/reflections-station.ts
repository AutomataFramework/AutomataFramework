import { defineGame, wasPressed, stick, clamp } from '@automataframework/core'
import * as studio from '@automataframework/3d'
import { createLook, modern, vintage, windowedIrradiance } from '@automataframework/3d/look'
import { readAsset, startGame } from '@automataframework/shell'
import { galleryTools } from '../../camera/src/stage.ts'
import { pointLight } from '../../shared/src/room.ts'
import { lookControls } from '../../pose/src/looks.ts'
import { block } from '../../shared/src/props.ts'

const tiers = ['low', 'medium', 'high', 'ultra'] as const
const moods = ['day', 'dusk', 'night'] as const
const next = <Value>(list: readonly Value[], value: Value) => list[(list.indexOf(value) + 1) % list.length]!
const texture = async (path: string) =>
  (await readAsset(new URL(`../../../3d/presets/textures/${path}`, import.meta.url).href)).blob()
const bytes = async (path: string) => new Uint8Array(await (await readAsset(path)).arrayBuffer())

export async function reflectionsStation(query: URLSearchParams) {
  const lightField = windowedIrradiance(studio.readLightField(await bytes('reflections/light.bin')))
  const hall = studio.readBuiltScene(await bytes('built/hall/shell.glb'), { light: lightField })
  const brass = { ...block({ x: 4.1, y: 0.4, z: 1.7 }), material: 'brass' }
  const file = new URL('../../../3d/presets/materials/cobble.json', import.meta.url)
  const base = studio.material.schema.parse(await (await readAsset(file.href)).json())
  const pictures = await studio.loadStockTextures(texture, [base.maps.normal!])
  const slate = { ...base, maps: { normal: base.maps.normal! }, roughness: 0.13, metallic: 0.45, normalStrength: 0.22 }
  const scene = { meshes: [...hall.meshes, brass], surfaces: { materials: { slate }, pictures } }
  const lamps = [pointLight({ x: 5.7, y: 2.2, z: 2 }, 'none', 1700, 6, [1, 0.78, 0.54])]
  const looks = [modern, vintage].map((preset) => createLook(preset, { scene, lightField, lamps }))
  const controls = lookControls()
  let tier = tiers.find((name) => name === query.get('tier')) ?? 'high'
  let mood = moods.find((name) => name === query.get('mood')) ?? 'day'
  let enabled = query.get('compare') !== 'off'
  let stage: studio.Stage3D
  function apply(toggle = false) {
    if (toggle) enabled = !enabled
    const passes = structuredClone(stage.look().passes)
    for (const level of tiers) {
      const cell = passes[level]
      const polished = enabled && level !== 'low'
      cell.reflections = !polished ? 'off' : level === 'medium' ? 'probes' : 'screen'
      const screen = level === 'ultra' && stage.rendererName3D() === 'webgpu'
      cell.globalLight = cell.reflections !== 'screen' ? 'baked' : screen ? 'screen' : 'probes'
      cell.specularAntiAliasing = cell.specularOcclusion = polished
      cell.lightmapFilter = polished ? 'bicubic' : 'bilinear'
      cell.resolutionScale = 1
    }
    stage.setLook({ passes, atmosphere: mood, jitter: false })
  }
  const tools = galleryTools({}, (surface) => {
    controls.connect((stage = surface))
    const { setQuality } = stage.looks!
    stage.looks!.setQuality = () => setQuality(tier)
    stage.hudValues = () => ({ tier, mood, setting: 'value_' + enabled, look: controls.active() })
    apply()
  })
  const gallery = defineGame({
    modules: [studio.module3D({ looks }), tools],
    start: () => ({ station: 'reflections', x: 0, near: false }),
    systems: {
      onTick: [
        (simulation) => {
          const player = simulation.state.game
          if (wasPressed(simulation, 'tier')) stage.looks!.setQuality((tier = next(tiers, tier)))
          if (wasPressed(simulation, 'mood')) stage.setLook({ atmosphere: (mood = next(moods, mood)) })
          if (controls.toggle(simulation)) apply()
          if (wasPressed(simulation, 'splat')) apply(true)
          if (wasPressed(simulation, 'walk')) player.near = !player.near
          player.x = clamp(player.x + stick(simulation, 'move')[0] * 0.04, -1.5, 1.5)
        },
      ],
      onPrepare: [
        ({ state: { game } }, renderer) =>
          studio.camera(renderer, {
            position3D: { x: 5 + game.x, y: 1.1, z: game.near ? 3.5 : 5.3 },
            target3D: { x: 4.4, y: 0.62, z: 1.6 },
            fieldOfView: 48,
          }),
      ],
    },
  })
  startGame(gallery)
}
