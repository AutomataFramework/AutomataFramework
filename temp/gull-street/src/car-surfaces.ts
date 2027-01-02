/** The order here is the number the car models carry in their colour channel. */
export const carSurfaces = [
  'carPaint',
  'chrome',
  'carGlass',
  'rubber',
  'carSeat',
  'carWhite',
  'carLens',
  'carTail',
  'carDark',
  'carPlate',
  'carTrim',
  'steel',
] as const
/** The engine copies every point of a custom-shaded model again each frame, so cars are drawn as many copies of one small patch. */
export const patchPoints = 2304
