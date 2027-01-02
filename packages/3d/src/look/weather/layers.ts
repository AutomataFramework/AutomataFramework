export type Sectors = readonly {
  use: 'interior' | 'roofed' | 'outside'
  loop2D: readonly (readonly [number, number])[]
  ceiling: number
}[]

export type WeatherLayers = {
  rain?: boolean
  wetness?: boolean
  buildup?: boolean
  crystals?: boolean
  spindrift?: boolean
  sheets?: boolean
}
