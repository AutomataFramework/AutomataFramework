import { targetTextures3D, type Resources3D } from '../frame-targets/resources.ts'
import { buffer3D, type ScreenPass3D } from '../render-graph/screen.ts'
import { meterWGSL, reductionWGSL, histogramWGSL } from '../exposure/meter.ts'
export function bloomSizes3D(width: number, height: number, levels: number) {
  return Array.from(
    { length: levels },
    (_, index) => [Math.max(1, width >> (index + 1)), Math.max(1, height >> (index + 1))] as const,
  )
}
export const bloomLimit3D = 1.6
const offsets = `
fn tap(uv:vec2f,x:f32,y:f32)->vec3f{
 return textureSampleLevel(image,linear,uv+vec2f(x,y)/vec2f(textureDimensions(image)),0.).rgb;
}`
const down = `
let rgb=(tap(uv,0.,0.)*4.+tap(uv,-1.,-1.)+tap(uv,1.,-1.)+tap(uv,-1.,1.)+tap(uv,1.,1.))*.125;`
const up = `
let corners=tap(uv,-.5,-.5)+tap(uv,.5,-.5)+tap(uv,-.5,.5)+tap(uv,.5,.5);
let sides=tap(uv,-1.,0.)+tap(uv,1.,0.)+tap(uv,0.,-1.)+tap(uv,0.,1.);
let glow=(tap(uv,0.,0.)*4.+corners*2.+sides)/16.;`
export function bloom3D(
  device: GPUDevice,
  targets: Resources3D,
  pass: ScreenPass3D,
  width: number,
  height: number,
  levels: number,
) {
  const histogram = levels > 3 ? buffer3D(device, targets, 260, true) : undefined
  const meter = histogram ? undefined : targetTextures3D(device, targets, 1, 1)('rgba16float')
  const pyramid = bloomSizes3D(width, height, levels).map(([w, h]) => {
    const texture = targetTextures3D(device, targets, w, h)
    return { down: texture('rgba16float'), up: texture('rgba16float') }
  })
  function run(encoder: GPUCommandEncoder, scene: GPUTexture) {
    let image = scene
    if (histogram) encoder.clearBuffer(histogram)
    if (meter) pass(encoder, 'exposure', meter, { image }, reductionWGSL, meterWGSL)
    for (const [i, level] of pyramid.entries()) {
      const measure = i === 0 ? histogram : undefined
      const count = measure ? 'atomicAdd(&bins[u32(clamp((meter(rgb)+12.)*4.,0.,63.))],1u);' : ''
      const output = i ? 'rgb' : `rgb*smoothstep(.8,1.65,peak)/(1.+peak/${bloomLimit3D})`
      pass(
        encoder,
        'bloom-down-' + (i + 1),
        level.down,
        { image },
        down + 'let peak=max(max(rgb.r,rgb.g),rgb.b);' + count + `return vec4f(${output},1.);`,
        offsets + (measure ? histogramWGSL : ''),
        measure,
      )
      image = level.down
    }
    for (let i = levels - 1; i >= 0; i--) {
      const level = pyramid[i]!
      const resolve = i === 0 ? histogram : undefined
      const finish = resolve ? 'if(all(pixel==vec2i(0))){resolveHistogram();}' : ''
      pass(
        encoder,
        'bloom-up-' + (i + 1),
        level.up,
        { image, detail: level.down },
        up + finish + 'return vec4f(mix(textureSampleLevel(detail,linear,uv,0.).rgb,glow,.84),1.);',
        offsets + (resolve ? histogramWGSL : ''),
        resolve,
      )
      image = level.up
    }
    return image
  }
  return { run, meter, histogram }
}
