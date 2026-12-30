import { drawCreatures, drawDark, drawFinds, drawKeeper, drawPlaces, drawRock, drawWeed } from './cast.ts'
import { drawCoast, drawRain } from './coast.ts'
import { lightCoast } from './light.ts'
import { drawBackWater, drawFrontWater, drawMarks, drawRing } from './water.ts'

/** From the back to the front. The rock comes after the water, so only what is in the sea looks wet. */
export const drawing = [
  lightCoast,
  drawCoast,
  drawBackWater,
  drawWeed,
  drawPlaces,
  drawCreatures,
  drawFinds,
  drawKeeper,
  drawFrontWater,
  drawRock,
  drawMarks,
  drawRing,
  drawRain,
  drawDark,
]
