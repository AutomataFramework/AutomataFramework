import { Vector3 } from 'three/webgpu'
import { uniform } from 'three/tsl'
import type { AtmosphereFields } from '../atmospheres/files.ts'

type Scattering = NonNullable<AtmosphereFields['scattering']>
export type SkyInput = {
  look?: import('../look/adapter.ts').FrameLook3D | undefined
  scattering: Scattering | undefined
  sun: { x: number; y: number; z: number; power: number; colour: number[] }
}

const earth: Scattering = {
  rayleigh: [0.0058, 0.0135, 0.0331],
  mie: 0.003996,
  mieDirection: 0.8,
  ozone: 1,
  ground: [0.08, 0.065, 0.052],
}

export function skyTables() {
  const air = {
    rayleigh: uniform(new Vector3()),
    ground: uniform(new Vector3()),
    sun: uniform(new Vector3()),
    light: uniform(new Vector3()),
    mie: uniform(0),
    forward: uniform(0),
    ozone: uniform(0),
  }
  let previous: number[] = []
  function changed({ scattering = earth, sun }: SkyInput) {
    const { rayleigh, mie, mieDirection, ozone, ground } = scattering
    const values = [...rayleigh, mie, mieDirection, ozone, ...ground, sun.x, sun.y, sun.z, ...sun.colour, sun.power]
    if (values.every((value, index) => value === previous[index])) return false
    previous = values
    air.rayleigh.value.fromArray(rayleigh)
    air.ground.value.fromArray(ground)
    air.sun.value.copy(sun)
    air.light.value.fromArray(sun.colour).multiplyScalar(sun.power)
    air.mie.value = mie
    air.forward.value = mieDirection
    air.ozone.value = ozone
    return true
  }
  return { air, changed }
}
