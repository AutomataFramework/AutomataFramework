import { uniformRow, lens } from '../../shared/layout.ts'

export const screenRows = {
  effects: uniformRow(0),
  skyWeather: uniformRow(1),
  horizon: uniformRow(2),
  output: uniformRow(3),
  film: uniformRow(4),
} as const
export const screenOffset = {
  gridWidth: screenRows.effects.x,
  gridHeight: screenRows.effects.w,
  bloomMode: screenRows.effects.z,
  skyWeather: screenRows.skyWeather.x,
  outputSize: screenRows.output.x,
  film: screenRows.film.x,
  toneMap: screenRows.film.x + lens.x,
} as const
