import type { VintageSettings3D } from '../settings/settings.ts'

export const resurrect64 = `2e222f 3e3546 625565 966c6c ab947a 694f62 7f708a 9babb2
   c7dcd0 ffffff 6e2727 b33831 ea4f36 f57d4a ae2334 e83b3b
   fb6b1d f79617 f9c22b 7a3045 9e4539 cd683d e6904e fbb954
   4c3e24 676633 a2a947 d5e04b fbff86 165a4c 239063 1ebc73
   91db69 cddf6c 313638 374e4a 547e64 92a984 b2ba90 0b5e65
   0b8a8f 0eaf9b 30e1b9 8ff8e2 323353 484a77 4d65b4 4d9be6
   8fd3ff 45293f 6b3e75 905ea9 a884f3 eaaded 753c54 a24b6f
   cf657f ed8099 831c5d c32454 f04f78 f68181 fca790 fdcbb0`
  .split(/\s+/)
  .map((value) => '#' + value)
const cache = new WeakMap<readonly string[], Float32Array<ArrayBuffer>>()
const empty = new Float32Array(0)
export function palette3D(choice: VintageSettings3D['palette']) {
  if (choice === 'off') return empty
  const colours = choice === 'resurrect64' ? resurrect64 : choice
  if (!Array.isArray(colours) || !colours.length || colours.length > 64)
    throw RangeError('Supply 1 to 64 palette colours.')
  const cached = cache.get(colours)
  if (cached) return cached
  const table = new Float32Array(colours.length * 4)
  for (const [i, hex] of colours.entries()) {
    if (typeof hex !== 'string' || !/^#[\da-f]{6}$/i.test(hex)) throw TypeError('Use #rrggbb palette colours.')
    const rgb = parseInt(hex.slice(1), 16)
    table.set([rgb >> 16, (rgb >> 8) & 255, rgb & 255, i], 4 * i)
  }
  // Alpha stores a single step towards shadow, selected by colour rather than list order.
  const value = (i: number) => 3 * table[i]! + 6 * table[i + 1]! + table[i + 2]!
  for (let i = 0; i < table.length; i += 4) {
    let best = Infinity
    for (let j = 0; j < table.length; j += 4) {
      if (value(j) >= value(i)) continue
      const delta = (c: number) => (table[i + c]! * 0.76 - table[j + c]!) ** 2
      const distance = 3 * delta(0) + 6 * delta(1) + delta(2)
      if (distance < best) {
        best = distance
        table[i + 3] = j / 4
      }
    }
  }
  cache.set(colours, table)
  return table
}

// Project the lens shift onto the native grid. Row three is the unit view
// direction, orthogonal to the centred image axes.
export function gridOffset3D(matrix: Float32Array, width: number, height: number) {
  const shift = (row: number) => [0, 4, 8].reduce((sum, i) => sum + matrix[i + row]! * matrix[i + 3]!, 0)
  return [Math.round((shift(0) * width) / 2), Math.round((-shift(1) * height) / 2)]
}
const bayer = '0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5'
export const paletteGLSL = `
vec3 quantise(vec3 base,ivec2 p,bool edge){
  if(s[0].x==0.)return edge?base*0.65:base;
  const int order[16]=int[16](${bayer});
  float threshold=float(order[(p.x&3)+4*(p.y&3)])-7.5;
  vec3 targetRGB=round(base*255.)+threshold*2.;
  float best=1e9;
  int index=4;
  for(int i=4;i<4+int(s[0].x);i++){
    vec3 delta=s[i].rgb-targetRGB;
    float score=dot(delta*delta,vec3(3.,6.,1.));
    if(score<best){best=score;index=i;}
  }
  if(edge)index=4+int(s[index].a);
  return s[index].rgb/255.;
}`
export const paletteWGSL = `
fn quantise(base:vec3f,p:vec2i,edge:bool)->vec3f{
  if(s[0].x==0.){return select(base,base*0.65,edge);}
  let order=array<i32,16>(${bayer});
  let threshold=f32(order[(p.x&3)+4*(p.y&3)])-7.5;
  let targetRGB=round(base*255.)+threshold*2.;
  var best=1e9f;
  var index=4;
  for(var i=4;i<4+i32(s[0].x);i++){
    let delta=s[i].rgb-targetRGB;
    let score=dot(delta*delta,vec3f(3.,6.,1.));
    if(score<best){best=score;index=i;}
  }
  if(edge){index=4+i32(s[index].a);}
  return s[index].rgb/255.;
}`
