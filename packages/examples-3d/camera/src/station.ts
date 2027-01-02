import {
  chromaticAberrationFilter,
  lensFlareFilter,
  type BuiltMesh,
  type LookSettings,
  type Shot,
} from '@automataframework/3d'
import type { Vector3D } from '@automataframework/core'
import { bulb } from '../../shared/src/props.ts'
import { pointLight, roomMesh, vintageBox } from '../../shared/src/room.ts'

function fronds(base: Vector3D, owner: number, scale: number) {
  const leaves = roomMesh('foliage', owner, 18 * 12 * 6)
  let vertex = 0
  for (let stem = 0; stem < 18; stem++) {
    const angle = stem * 2.39996
    const reach = 0.24 + (stem % 5) * 0.06
    const height = 1.25 - reach
    for (let segment = 0; segment < 12; segment++) {
      for (const corner of [0, 1, 2, 2, 1, 3]) {
        const t = (segment + (corner >> 1)) / 12
        const side = ((corner & 1) - 0.5) * 0.105 * Math.sin(Math.PI * t)
        const radius = t * t * reach
        const x = Math.cos(angle) * radius + side
        const z = Math.sin(angle) * radius
        const y = height * (1 - (1 - t) ** 2) - 0.16 * t ** 4
        leaves.positions.set([base.x + scale * x, base.y + scale * y, base.z + scale * z], vertex * 3)
        leaves.normals.set([0, t, 1 - t], vertex * 3)
        leaves.tangents.set([1, 0, 0], vertex * 3)
        leaves.uv.set([corner & 1, t], vertex * 2)
        leaves.sky[vertex++] = 180
      }
    }
  }
  return leaves
}

export function gardenLights(meshes: BuiltMesh[]) {
  const lights = []
  for (const [index, position] of [
    { x: 3.98, y: 1.57, z: 1.42 },
    { x: 5.95, y: 1.62, z: -2.6 },
    { x: 6.34, y: 1.95, z: -3.6 },
    { x: 3.35, y: 1.93, z: -3.6 },
    { x: 2.85, y: 2.15, z: -3.5 },
  ].entries()) {
    const id = 2100 + index * 4
    const lamp = bulb(position)
    lamp.owner = id
    const centre = [position.x, position.y, position.z]
    for (const [i, value] of lamp.positions.entries()) {
      const origin = centre[i % 3]!
      lamp.positions[i] = origin + (value - origin) * (index ? 0.48 : 0.21)
    }
    const stem = vintageBox('brass', { ...position, y: position.y / 2 }, { x: 0.018, y: position.y, z: 0.018 }, id + 1)
    const pot = { ...position, x: position.x + (index ? 0.22 : -0.09), y: index ? 0.43 : 0.9 }
    meshes.push(lamp, stem, vintageBox('slate', { ...pot, y: pot.y / 2 }, { x: 0.32, y: pot.y, z: 0.32 }, id + 2))
    meshes.push(fronds(pot, id + 3, index ? 1.35 : 0.65))
    lights.push(pointLight(position, 'none', index ? 450 : 100, 2.5, [1, 0.55, 0.24]))
  }
  return lights
}

export function cameraStation(query: URLSearchParams) {
  const motion = query.get('motion') === 'on'
  const aperture = query.get('aperture') === '8' ? 8 : 1.4
  const deband = query.get('deband')
  const upscale = query.get('upscale')
  const filters = [
    {
      name: 'grade',
      id: 'grade',
      on: true,
      settings: { deband: deband === 'strong' || deband === 'off' ? deband : 'light' },
    },
    { name: 'lensFlare', id: 'flare', on: query.get('flare') === 'on', settings: { strength: 0.4 } },
    {
      name: 'chromaticAberration',
      id: 'aberration',
      on: query.get('aberration') === 'on',
      settings: { strength: 0.35 },
    },
  ]
  return {
    filters,
    effects: [chromaticAberrationFilter(), lensFlareFilter()],
    configure(passes: LookSettings['passes']) {
      for (const tier of ['low', 'medium', 'high', 'ultra'] as const) {
        const pass = passes[tier]
        const high = tier === 'high' || tier === 'ultra'
        pass.depthOfField = tier === 'low' ? 'off' : 'photo'
        pass.motionBlur = high && motion ? 'photo' : 'off'
        pass.antiAliasing = query.get('aa') === 'edges' ? 'edges' : 'off'
        pass.upscale =
          upscale === 'temporal' && high
            ? 'temporal'
            : upscale === 'spatial' || upscale === 'temporal'
              ? 'spatial'
              : 'off'
        pass.resolutionScale = pass.upscale === 'off' && query.get('scale') !== 'reduced' ? 1 : 0.75
      }
    },
    shot(yaw: number, pitch: number, x: number, sharp: boolean, mood: string, aspect: number): Shot {
      const shutter = motion ? 1 / 240 : aperture ** 2 / 40000
      return {
        position3D: { x: 4.5 + x, y: 1.38, z: 2.72 },
        target3D: { x: 4.5 + x + 3.34 * Math.sin(yaw), y: 1.22 + pitch * 3, z: 2.72 - 3.34 * Math.cos(yaw) },
        fieldOfView: aspect < 1 ? 43 : 39,
        atmosphere: mood,
        physical: { aperture, shutter, sensitivity: (100 * aperture ** 2) / (40000 * shutter) },
        cutscene: true,
        focusDistance: 3.34,
        focusStrength: sharp ? 0 : 1,
      }
    },
  }
}
