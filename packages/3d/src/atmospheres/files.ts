import dayOutdoors from './day-outdoors.json' with { type: 'json' }
import day from './day.json' with { type: 'json' }
import dusk from './dusk.json' with { type: 'json' }
import fog from './fog.json' with { type: 'json' }
import night from './night.json' with { type: 'json' }
import rain from './rain.json' with { type: 'json' }
import vintageDay from './vintage-day.json' with { type: 'json' }
import vintageDusk from './vintage-dusk.json' with { type: 'json' }
import vintageFog from './vintage-fog.json' with { type: 'json' }
import vintageNight from './vintage-night.json' with { type: 'json' }
import vintageRain from './vintage-rain.json' with { type: 'json' }
export { atmosphereFields, fogFields, type AtmosphereFields, type FogFields } from './later/schema.ts'
export const skies = Object.freeze([
  dayOutdoors,
  day,
  dusk,
  fog,
  night,
  rain,
  vintageDay,
  vintageDusk,
  vintageFog,
  vintageNight,
  vintageRain,
])
