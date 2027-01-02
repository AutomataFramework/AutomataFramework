// The GPU indexes vec4 rows. CPU buffers address their individual floats.
export const floatsPerRow = 4
export function uniformRow(index: number) {
  const x = index * floatsPerRow
  return { index, x, y: x + 1, z: x + 2, w: x + 3 } as const
}

export const sceneRows = {
  colour: uniformRow(4),
  finish: uniformRow(5),
  daylight: uniformRow(6),
  glowRegion: uniformRow(7),
  skyTop: uniformRow(8),
  // Three surface layers use two rows each between the fade controls and the sky colours.
  layers: uniformRow(10),
  skyHorizon: uniformRow(16),
  skyGround: uniformRow(17),
} as const

export const figureRows = {
  clip: uniformRow(0),
  normals: uniformRow(4),
  surface: uniformRow(7),
  tint: uniformRow(8),
  light: uniformRow(9),
  lighting: uniformRow(10),
  probeLobes: uniformRow(11),
  splat: uniformRow(17),
  model: uniformRow(20),
  previousClip: uniformRow(24),
  previousModel: uniformRow(28),
} as const
// Meshes use the spare w channels of three normals and six probe lobes for the previous basis.
// The splat row is free on meshes and holds the previous translation.
export const priorBasis = [
  figureRows.normals.index,
  figureRows.probeLobes.index,
  figureRows.probeLobes.index + 3,
] as const
export const figureOffset = {
  normals: figureRows.normals.x,
  sunWeight: figureRows.surface.x,
  glow: figureRows.surface.y,
  cutout: figureRows.surface.z,
  tint: figureRows.tint.x,
  owner: figureRows.tint.w,
  sunDirection: figureRows.light.x,
  bark: figureRows.light.y,
  lighting: figureRows.lighting.x,
  opacity: figureRows.lighting.w,
  splatSettings: figureRows.splat.x,
  pixelWidth: figureRows.splat.y,
  pixelHeight: figureRows.splat.z,
  model: figureRows.model.x,
  previousClip: figureRows.previousClip.x,
  previousModel: figureRows.previousModel.x,
} as const

export const batchFloats = figureRows.lighting.x
export const plainOffset = {
  tint: uniformRow(4).x,
  opacity: uniformRow(4).w,
  eye: uniformRow(5).x,
  open: uniformRow(5).w,
} as const

export const lens = uniformRow(4)
export const filmLayout = {
  exposure: uniformRow(0),
  lens,
  fog: uniformRow(5),
  viewport: uniformRow(6),
  eye: uniformRow(7),
  projection: uniformRow(8),
  waterBounds: uniformRow(12),
  water: uniformRow(13),
  jitter: uniformRow(14),
  bounce: uniformRow(15),
} as const
export const filmLength = filmLayout.bounce.index + 1
export const filmOffset = {
  time: lens.y,
  hasFixedExposure: lens.w,
  fogDensity: filmLayout.fog.w,
  hasPreviousFrame: filmLayout.viewport.y,
  size: filmLayout.viewport.z,
  eye: filmLayout.eye.x,
  waterHeight: filmLayout.eye.w,
  projection: filmLayout.projection.x,
  jitterX: filmLayout.jitter.x,
  jitterY: filmLayout.jitter.y,
  emissionGain: filmLayout.jitter.z,
} as const
export const drawView = uniformRow(9)

export const contactLimit = 16
export const contactRows = 2
export const contactStride = contactRows * floatsPerRow

// Built meshes have world-space vertices and leave the model matrix rows free.
export const mapRows = {
  surface: uniformRow(20),
  detail: uniformRow(21),
  transmission: uniformRow(22),
  pane: uniformRow(23),
}
