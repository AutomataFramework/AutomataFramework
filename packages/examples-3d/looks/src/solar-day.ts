import * as core from '@automataframework/core'
import * as studio from '@automataframework/3d'
import * as looks from '@automataframework/3d/look'

export function solarDay(atmosphere: 'day' | 'sunmist') {
  const clock = { latitude: 42, day: 81, north: 0 }
  const noon = studio.atmospherePresets.day!
  const dusk = studio.atmospherePresets.dusk!
  const dawn = {
    ...noon,
    sun: { ...noon.sun!, colour: '#ffd4ab', kelvin: 4300, lux: 26000, ambient: 0.42 },
    gains: { ...noon.gains, bounce: 0.13 },
    grade: { exposure: -0.6, temperature: -0.55, tint: -0.04, vibrance: 0.1, lift: 0 },
  }
  const goldenHour = {
    ...dusk,
    sun: { ...dusk.sun!, colour: '#ffa757', kelvin: 2700, lux: 60000, ambient: 0.4 },
    gains: { ...dusk.gains, bounce: 0.1 },
    grade: {
      exposure: -0.63,
      brilliance: 0.28,
      temperature: 0.42,
      tint: -0.22,
      vibrance: 0.12,
      saturation: 0.2,
      lift: 0.005,
    },
  }
  const sunset = {
    ...goldenHour,
    sun: { ...dusk.sun!, colour: '#ffe2ca', kelvin: 4900, lux: 140000, ambient: 0.34 },
    grade: {
      exposure: -0.23,
      brilliance: 0.28,
      temperature: 0.26,
      tint: -0.46,
      vibrance: 0.05,
      saturation: 0.08,
      lift: 0.004,
    },
  }
  const sun = { ...dawn.sun, direction3D: studio.sunDirection(6, clock) }
  let previousHour = -1
  function update(stage: studio.Stage3D, film: looks.Film) {
    const hour = 6 + core.clamp((film.time ?? 0) / 5, 0, 12)
    if (hour === previousHour) return
    previousHour = hour
    const morning = hour <= 12
    const share = (hour - (morning ? 6 : 12)) / 6
    const direction = studio.sunDirection(hour, clock)
    // Let scattering supply the warmth as the sun drops through the last two degrees.
    const evening = studio.blendAtmosphere(goldenHour, sunset, (0.04 - direction.y) / 0.02)
    const air = morning ? studio.blendAtmosphere(dawn, noon, share) : studio.blendAtmosphere(noon, evening, share)
    Object.assign(sun, air.sun, { direction3D: direction })
    stage.setLook({ atmosphere, filters: [{ id: 'grade', name: 'grade', on: true, settings: air.grade }] })
    stage.setWeather(morning ? 'night' : 'dusk', morning ? (1 - share) * 0.42 : share)
    // Weather blends stock presets. Apply the custom bounce and meter from the solar keyframes.
    film.lighting = { ...air.gains, lux: air.meter }
  }
  function reset() {
    previousHour = -1
  }
  return {
    get sun() {
      const { direction3D, lux, kelvin, ambient } = sun
      return { direction3D, lux, kelvin, ambient, strength: lux / 100000, colour: [1, 1, 1] as const }
    },
    update,
    reset,
  }
}
