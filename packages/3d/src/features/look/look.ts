import { screen3D, type ProgramSource3D } from '../backend/backend.ts'
type Frame3D = { width: number; height: number; near: number; far: number }
export type Look3D = {
  name: string
  grid?: { rowsLeast: number; rowsMost: number }
  wgsl: string
  glsl: string
  uniforms?(frame: Frame3D): Float32Array
}

export function chooseLook3D(name = 'automata', looks: readonly Look3D[]) {
  const look = looks.find((candidate) => candidate.name === name)
  if (!look)
    throw new Error(
      `automata.json asks for the look "${name}", but the game did not hand it in. Pass it to openStage3D({ looks: [...] }).`,
    )
  return look
}
export function cell3D(keep: number, grid: NonNullable<Look3D['grid']>) {
  const target = (grid.rowsLeast + grid.rowsMost) / 2
  const lower = Math.max(1, Math.floor(keep / target))
  return Math.abs(keep / lower - target) < Math.abs(keep / (lower + 1) - target) ? lower : lower + 1
}
export function program3D(look: Look3D): ProgramSource3D {
  return {
    pass: 'present',
    vertex: screen3D.vertex,
    fragment:
      `
 uniform highp sampler2D colourTarget;
 uniform highp sampler2D depthTarget;
 uniform highp usampler2D ownerTarget;
 struct Frame { ivec2 size; float near; float far; vec4 values[16]; };
 uniform Frame frame;
 ` + look.glsl,
    wgsl:
      screen3D.wgsl +
      `
 @group(0) @binding(0) var colourTarget:texture_2d<f32>;
 @group(0) @binding(1) var depthTarget:texture_depth_2d;
 @group(0) @binding(2) var ownerTarget:texture_2d<u32>;
 struct Frame { size:vec2i, near:f32, far:f32, values:array<vec4f,16> }
 @group(0) @binding(3) var<uniform> frame:Frame;
 ` +
      look.wgsl,
  }
}
