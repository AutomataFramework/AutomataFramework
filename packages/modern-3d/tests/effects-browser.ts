import type { GraphicsBackend3D } from '@automataframework/3d'
import { buffer3D, screenPasses3D } from '../src/features/render-graph/screen.ts'
import { readTexture3D } from '../src/features/frame-targets/read.ts'
import { resources3D, targetTextures3D } from '../src/features/frame-targets/resources.ts'
import { filmData3D, type Film3D } from '../src/features/tone-map/grade.ts'
import { toneWGSL3D, sharpenWGSL3D } from '@automataframework/3d/scene'
import { priorVisibilityWGSL } from '../src/features/pbr-shaders/high.ts'
import { fogWGSL } from '../src/features/height-fog/fog.ts'
import { reprojectWGSL } from '../src/features/ambient-occlusion/gtao.ts'
import { velocityWGSL } from '../src/features/motion-vectors/velocity.ts'
import { cameraFrame3D } from '../src/features/temporal-aa/frame.ts'
import { resolveWGSL } from '../src/features/temporal-aa/resolve.ts'
import { bloom3D } from '../src/features/bloom/chain.ts'
import { wavesWGSL } from '../src/features/water/surface.ts'
export async function effects() {
  const device = await (await navigator.gpu.requestAdapter())!.requestDevice()
  const backend = { account() {} } as unknown as GraphicsBackend3D
  const resources = resources3D(backend)
  const film = buffer3D(device, resources, 256)
  const pass = screenPasses3D(device, film)
  const texture = targetTextures3D(device, resources, 9, 9)
  const image = texture('rgba16float'),
    velocity = texture('rg16float'),
    history = texture('rgba16float')
  const output = texture('rgba8unorm')
  device.pushErrorScope('validation')
  const encoder = device.createCommandEncoder()
  pass(encoder, 'patch', image, {}, 'return vec4f(select(.2,.375,all(pixel==vec2i(4))));')
  pass(encoder, 'velocity', velocity, {}, 'return vec4f(1./9.,0.,0.,0.);')
  pass(encoder, 'prior', history, {}, 'return vec4f(select(1.,.25,pixel.x==3),1.,1.,1.);')
  const bloom = bloom3D(device, resources, pass, 9, 9, 4)
  const impulse = texture('rgba16float')
  pass(encoder, 'impulse', impulse, {}, 'return vec4f(select(.05,32.,all(pixel==vec2i(4))));')
  const glow = bloom.run(encoder, impulse)
  device.queue.submit([encoder.finish()])
  async function sample(
    label: string,
    settings: Film3D,
    body: string,
    helpers = '',
    inputs: Record<string, GPUTexture> = {},
    data = filmData3D(settings),
  ) {
    data[25] = 1
    device.queue.writeBuffer(film, 0, data)
    const command = device.createCommandEncoder()
    pass(command, label, output, inputs, body, helpers)
    device.queue.submit([command.finish()])
    const bytes = await readTexture3D(backend, device, output)
    return label === 'grey-ramp' ? Array.from(bytes.slice(0, 16)) : [bytes[0]!, bytes[160]!]
  }
  async function grade(settings: Film3D) {
    return sample(
      'tone',
      settings,
      'return vec4f(tone(vec3f(select(.04,.8,pixel.x==4)),uv),1.);',
      toneWGSL3D({ uniform: 'film', group: 0, binding: 9 }),
    )
  }
  const sharp = (sharpness: number) =>
    sample(
      'cas',
      { grade: { sharpness } },
      'return vec4f(sharpen(uv),1.);',
      sharpenWGSL3D({ uniform: 'film', group: 0, binding: 9 }, 'image'),
      { image },
    )
  const wave = (time: number) => sample('wave', { time }, 'return vec4f(.5+displacement(uv).y*5.);', wavesWGSL(6))
  const frame = cameraFrame3D({ film: { lessMotion: true } }, true, 9, 9)
  const identity = new Float32Array(16)
  for (const index of [0, 5, 10, 15]) identity[index] = 1
  const motion = []
  for (let index = 0; index < 4; index++) {
    const { data } = frame(identity, { x: 0, y: 0, z: 0 })
    motion.push(
      sample(
        'motion',
        {},
        `
    d[24]=vec4f(1,0,0,0);d[25]=vec4f(0,1,0,0);d[26]=vec4f(0,0,1,0);d[27]=vec4f(0,0,0,1);
    let p=vec3f(.23,-.31,.5);
    let delta=velocity(p,p-vec3f(select(0.,.5,pixel.x==4),0,0));
    return vec4f(select(1.,0.,all(delta==vec2f(0))));`,
        `var<private> d:array<vec4f,28>;
    fn projection()->mat4x4f{return mat4x4f(film[8],film[9],film[10],film[11]);}` + velocityWGSL,
        {},
        data,
      ),
    )
  }
  // Shift the previous projection by one texel so the centre samples the crevice at column three.
  const visibility = (previousAO: GPUTexture) =>
    sample(
      'crevice',
      {},
      `d[24]=vec4f(1,0,0,0);d[25]=vec4f(0,1,0,0);d[26]=vec4f(0,0,1,0);d[27]=vec4f(-2./9.,0,0,1);
    let p=vec3f((uv-.5)*vec2f(2,-2),0.);
    return vec4f(.8*visibilityAt(p,.6,.3));`,
      'var<private> d:array<vec4f,28>;' +
        priorVisibilityWGSL.replace(/@group.*previousAO:.*;/, '').replace('skySampler', 'linear'),
      { previousAO },
    )
  const white = texture('rg16float')
  const clear = device.createCommandEncoder()
  pass(clear, 'unoccluded', white, {}, 'return vec4f(1.);')
  device.queue.submit([clear.finish()])
  const results = {
    crevice: await visibility(history),
    open: await visibility(white),
    motion: await Promise.all(motion),
    greys: await sample(
      'grey-ramp',
      { toneMap: 'AgX' },
      'let grey=vec4f(.18,.8,1.,16.)[min(pixel.x,3)];return vec4f(tone(vec3f(grey),uv),1.);',
      toneWGSL3D({ uniform: 'film', group: 0, binding: 9 }),
    ),
    neutral: await grade({}),
    brilliant: await grade({ grade: { brilliance: 1 } }),
    agx: await grade({ toneMap: 'AgX' }),
    soft: await sharp(0),
    sharp: await sharp(1),
    still: await wave(0),
    moving: await wave(0.6),
    fog: await sample(
      'fog',
      { fog: { density: 0.1, falloff: 1, colour: [1, 1, 1] } },
      'let eye=vec3f(0.,f32(pixel.x),0.);return vec4f(fog(vec3f(0),eye,eye+vec3f(10,0,0)),1.);',
      fogWGSL,
    ),
    temporal: await sample('taa', {}, resolveWGSL, '', { image, history, velocity }),
    occlusion: await sample('ao', {}, reprojectWGSL, '', { image, occlusion: history, velocity }),
    glow: await sample('bloom', {}, 'return textureSampleLevel(glow,linear,uv,0.);', '', { glow }),
  }
  const error = await device.popErrorScope()
  resources.close()
  device.destroy()
  if (error) throw Error(error.message)
  return results
}
