import { bakedSkyInput } from '../surface/baked-light/sky.ts'
import { rectangleRows } from '../../uniform-layout/lighting.ts'
import { pictureInputs } from '../spots/layout.ts'
import { packAlbedo } from './albedo.ts'
import { growth } from '../shared/grow.ts'
import type { ShaderSource } from '@automataframework/core/render'
import { geometryInputs, snap, snappedVelocity } from '../geometry/grid.ts'
import { bayerThreshold } from '@automataframework/core/render'
import { Discard, Fn, screenCoordinate, vec3 } from 'three/tsl'
import { figureOpacity } from '../shared/slots.ts'
import { rows, type Row, type Triple, type Scalar } from '../shared/records.ts'
import { lightLimit } from '../shared/lamps.ts'

type Builder = Pick<ShaderSource, 'features' | 'inputs' | 'build'>
type Mode = 'RETRO' | 'PHYSICAL'
type Modes = Partial<Record<Mode, Builder>>
type Kind = 'scene' | 'decal' | 'pond' | 'mesh' | 'splat' | 'sprite' | 'rain'

export function addSpecularFeatures(
  selected: string[],
  source: ShaderSource,
  passes?: { specularAntiAliasing: boolean; specularOcclusion: boolean },
) {
  if (!passes?.specularAntiAliasing || !source.features.includes('SPECULAR_AA')) return
  selected.push('SPECULAR_AA')
  if (passes.specularOcclusion) selected.push('BENT_OCCLUSION')
}

function forward(name: Kind) {
  const modes: Modes = {}
  const features: string[] =
    name === 'scene'
      ? ['SNOW', 'CORNER_OCCLUSION', 'BAKED_LIGHTMAP', 'BICUBIC_LIGHTMAP', 'SPECULAR_AA', 'BENT_OCCLUSION']
      : []
  features.push('REFLECTIVE', 'SCREEN_ALBEDO', ...geometryInputs.map(({ feature }) => feature))
  const inputs: (ShaderSource['inputs'][number] & { mode?: Mode })[] = [...geometryInputs]
  if (name === 'scene') {
    inputs.push({ ...bakedSkyInput, mode: 'PHYSICAL' })
    features.push(bakedSkyInput.feature, 'SURFACE_LAYERS', 'WEATHERING', 'VERTEX_MASK')
    inputs.push(
      { name: 'layerValues', type: 'vec4', length: 6, mode: 'PHYSICAL', feature: 'SURFACE_LAYERS' },
      { name: 'weatherAmounts', type: 'vec3', feature: 'WEATHERING' },
    )
    for (let slot = 0; slot < 3; slot++) {
      const feature = 'LAYER_MAP_' + slot
      features.push(feature)
      inputs.push({ name: 'layerMask' + slot, type: 'texture', mode: 'PHYSICAL', feature })
    }
    features.push('LOCAL_PROBES')
    inputs.push({ name: 'reflectionCubes', type: 'texture', feature: 'LOCAL_PROBES' })
    features.push('GLOBAL_PROBES', 'QUADRATIC_PROBES', 'PARALLAX', 'DETAIL_MAP', 'TRIPLANAR', 'BROKEN_TILING')
    inputs.push(
      { name: 'heightMap', type: 'texture', feature: 'PARALLAX' },
      { name: 'relief', type: 'vec2', feature: 'PARALLAX' },
      { name: 'detailMap', type: 'texture', feature: 'DETAIL_MAP' },
      { name: 'detailSize', type: 'f32', feature: 'DETAIL_MAP' },
    )
  }
  if (name === 'scene' || name === 'mesh' || name === 'splat') {
    features.push('MATERIAL_LOBES')
    inputs.push({ name: 'materialLobes', type: 'vec4', length: 2, mode: 'PHYSICAL', feature: 'MATERIAL_LOBES' })
  }
  if (name === 'mesh') {
    features.push('MOTION_MODEL')
    inputs.push(growth)
    features.push(growth.feature)
    features.push('DETAIL_MASK', 'WIND', 'PASS_COLOUR', 'FRESNEL')
    inputs.push({ name: 'passColour', type: 'vec4', feature: 'PASS_COLOUR' })
    inputs.push({ name: 'detailMask', type: 'f32', feature: 'DETAIL_MASK' })
  }
  if (name !== 'rain') {
    features.push('SPOT_CONES', 'LAMP_PICTURES', 'DIRECT_LAMPS')
    inputs.push(...pictureInputs)
    features.push('IBL', 'PROBE', 'MANUAL_PROBE', 'PANORAMA')
    inputs.push(
      { name: 'probe', type: 'vec4', feature: 'IBL' },
      { name: 'irradiance', type: 'cube', feature: 'PROBE' },
      { name: 'panorama', type: 'texture', feature: 'PANORAMA' },
    )
  }
  const source: ShaderSource = {
    name: 'forward ' + name,
    features,
    parameters: name === 'decal' || name === 'rain' ? [] : lightLimit,
    get inputs() {
      return inputs
    },
    build(context) {
      const selected = context.choice.features
      const retro = selected.includes('RETRO')
      const physical = selected.includes('PHYSICAL')
      const builder = retro ? modes.RETRO : modes.PHYSICAL
      if (retro === physical || !builder || (selected.includes('PAINTED') && !retro))
        throw Error('Expected one supported shading mode for ' + name)
      const built: ReturnType<Builder['build']> & { priorPoint?: Triple; centre?: Row; albedo?: Triple } =
        builder.build(context)
      if (retro && selected.includes('DEPTH_ONLY') && selected.includes('SHADOW_ATLAS'))
        return { ...built, polygonOffset: { factor: 1, units: 1 } }
      const result = { ...built }
      if (selected.includes('SCREEN_ALBEDO')) {
        const albedo = packAlbedo(built.albedo && !selected.includes('UNLIT') ? built.albedo : vec3(0))
        result.outputs = { ...result.outputs, albedo }
      }
      if (!selected.includes('DEPTH_ONLY') && (selected.includes('VERTEX_SNAP') || selected.includes('PIXEL_GRID'))) {
        // Move splats as a unit. Rounding the corners separately can collapse a small footprint.
        const original = result.position as Row
        const position = snap(result.centre ?? original, context)
        result.position = result.centre ? original.add(position.sub(result.centre)) : position
        if (result.outputs?.velocity && result.priorPoint && !selected.includes('UNLIT')) {
          const snapped = snappedVelocity(context, position, result.priorPoint)
          const velocity =
            selected.includes('PIXEL_GRID') && !selected.includes('VERTEX_SNAP')
              ? (context.input('pixelGrid') as Row).z.greaterThan(0).select(snapped, result.outputs.velocity as Row)
              : snapped
          result.outputs = { ...result.outputs, velocity }
        }
      }
      if (name !== 'scene' && selected.includes('DITHER_FADES')) {
        const ink = result.colour as Row
        const opacity = figureOpacity(rows(context.input, 'draw'))
        result.colour = Fn(() => {
          const colour = ink.toVar()
          Discard(opacity.oneMinus().greaterThan(bayerThreshold(screenCoordinate.xy)))
          return colour
        })()
      }
      if (selected.includes('DETAIL_MASK')) {
        const ink = result.colour as Row
        const mask = context.input('detailMask') as Scalar
        result.colour = Fn(() => {
          const colour = ink.toVar()
          const threshold = bayerThreshold(screenCoordinate.xy)
          Discard(mask.greaterThan(0).select(threshold.greaterThanEqual(mask), threshold.lessThan(mask.negate())))
          return colour
        })()
      }
      return result
    },
  }
  return {
    source,
    modes,
    link(mode: Mode, builder: Builder) {
      Object.defineProperty(modes, mode, { value: builder })
      features.push(mode, ...builder.features.filter((flag) => !features.includes(flag)))
      if (!features.includes('SUN_OFF')) features.push('SUN_MAP', 'SUN_OFF', 'NO_SHADOWS', 'SHADOW_ATLAS', 'SOFT_SUN')
      if (mode === 'RETRO') {
        inputs.push({ name: 'sky', type: 'cube', feature: 'SCATTERING_SKY' })
        features.push('SCATTERING_SKY', 'FILM_LINEAR', 'FILM_VELOCITY', 'FILM_NORMAL', 'SUN_SHARE')
        for (const matrix of ['currentView', 'priorView'])
          inputs.push({ name: matrix, type: 'mat4', feature: 'FILM_VELOCITY' })
      } else {
        if (name !== 'rain') {
          features.push('AREA_LIGHTS')
          inputs.push(
            {
              name: 'rectangles',
              mode,
              type: 'vec4',
              length: rectangleRows.capacity * rectangleRows.stride,
              feature: 'AREA_LIGHTS',
            },
            { name: 'ltcMatrix', mode, type: 'texture', feature: 'AREA_LIGHTS' },
            { name: 'ltcAmplitude', mode, type: 'texture', feature: 'AREA_LIGHTS' },
          )
        }
        features.push('SCREEN_NORMAL', 'SCREEN_VELOCITY')
        if (name === 'scene') features.push('BLEND_FADES', 'SHELTER')
        if (name !== 'rain' && name !== 'pond' && name !== 'decal') features.push('DITHER_FADES')
      }
      inputs.push(...builder.inputs.map((input) => ({ ...input, mode })))
    },
  }
}

// Each renderer links its own TSL code once. A single-mode game never imports the other builders.
const family = {
  scene: forward('scene'),
  decal: forward('decal'),
  pond: forward('pond'),
  mesh: forward('mesh'),
  splat: forward('splat'),
  sprite: forward('sprite'),
  rain: forward('rain'),
}
export function link(mode: Mode, programs: Partial<Record<Kind, Builder>>) {
  for (const name of Object.keys(programs) as Kind[]) family[name].link(mode, programs[name]!)
}
export function flags(kind: Kind, mode: Mode) {
  return family[kind].modes[mode]?.features
}

export const scene: ShaderSource = family.scene.source
export const decal: ShaderSource = family.decal.source
export const pond: ShaderSource = family.pond.source
export const mesh: ShaderSource = family.mesh.source
export const splat: ShaderSource = family.splat.source
export const sprite: ShaderSource = family.sprite.source
export const rain: ShaderSource = family.rain.source
