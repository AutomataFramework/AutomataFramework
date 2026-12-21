import { lightingGLSL, lightingWGSL } from './sun.ts'
export const headerGLSL = `
uniform highp vec4 d[216];
uniform highp sampler2D offsets;
`
export const fragmentGLSL = `
uniform highp sampler2D picture;
uniform highp vec4 drawData[20];
#define d drawData
${lightingGLSL}
`
export const resultGLSL = `
layout(location=0) out vec4 colour;
layout(location=1) out uint owner;`
export const headerWGSL = `
@group(0) @binding(0) var<uniform> d:array<vec4f,216>;
@group(0) @binding(1) var picture:texture_2d<f32>;
@group(0) @binding(2) var filtering:sampler;
@group(0) @binding(3) var offsets:texture_2d<f32>;
${lightingWGSL}
struct Result{@location(0) colour:vec4f,@location(1) owner:u32}
`
