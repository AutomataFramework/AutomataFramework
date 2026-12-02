// One plain look for every piece: one sun and an ambient light, the vertex colours times the piece's colour, and a
// dither that cuts a piece away (or lets the player be seen through) without sorting anything by depth.

export const glVertex = `
in vec3 aPosition;
in vec3 aNormal;
in vec3 aColor;
uniform mat4 uViewProjection;
uniform mat4 uModel;
out vec3 vNormal;
out vec3 vColor;
void main() {
  vNormal = mat3(uModel) * aNormal;
  vColor = aColor;
  gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);
}`

export const glFragment = `
in vec3 vNormal;
in vec3 vColor;
uniform vec3 uSun;
uniform float uAmbient;
uniform vec4 uColor;
uniform float uDither;
out vec4 finalColor;
float bayer2(vec2 p) { return mod(2.0 * p.x + 3.0 * p.y, 4.0); }
void main() {
  vec2 cell = floor(mod(gl_FragCoord.xy, 4.0));
  float order = 4.0 * bayer2(mod(cell, 2.0)) + bayer2(floor(cell / 2.0));
  if (uDither > 0.0 && (order + 0.5) / 16.0 < uDither) discard;
  float light = uAmbient + (1.0 - uAmbient) * max(dot(normalize(vNormal), uSun), 0.0);
  finalColor = vec4(vColor * uColor.rgb * light, 1.0);
}`

export const wgsl = `
struct Scene { uViewProjection: mat4x4<f32>, uSun: vec3<f32>, uAmbient: f32 };
struct Piece { uModel: mat4x4<f32>, uColor: vec4<f32>, uDither: f32 };
@group(0) @binding(0) var<uniform> scene: Scene;
@group(1) @binding(0) var<uniform> piece: Piece;
struct Between { @builtin(position) position: vec4<f32>, @location(0) normal: vec3<f32>, @location(1) color: vec3<f32> };
fn bayer2(p: vec2<f32>) -> f32 { return (2.0 * p.x + 3.0 * p.y) % 4.0; }
@vertex
fn mainVertex(@location(0) aPosition: vec3<f32>, @location(1) aNormal: vec3<f32>, @location(2) aColor: vec3<f32>) -> Between {
  var out: Between;
  let model = piece.uModel;
  out.normal = (model * vec4<f32>(aNormal, 0.0)).xyz;
  out.color = aColor;
  out.position = scene.uViewProjection * model * vec4<f32>(aPosition, 1.0);
  return out;
}
@fragment
fn mainFragment(input: Between) -> @location(0) vec4<f32> {
  let cell = floor(input.position.xy % vec2<f32>(4.0, 4.0));
  let order = 4.0 * bayer2(cell % vec2<f32>(2.0, 2.0)) + bayer2(floor(cell / 2.0));
  if (piece.uDither > 0.0 && (order + 0.5) / 16.0 < piece.uDither) { discard; }
  let light = scene.uAmbient + (1.0 - scene.uAmbient) * max(dot(normalize(input.normal), scene.uSun), 0.0);
  return vec4<f32>(input.color * piece.uColor.rgb * light, 1.0);
}`
