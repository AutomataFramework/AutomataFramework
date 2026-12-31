import { atmosphere, prepareFog, type FogView } from '../../fog/node.ts'
import { skyNodes, type SkyView } from '../../sky/sky-node.ts'
import { modernCards, bloomChain } from '../cards/modern.ts'
import { lightRows } from '../../shaders/modern/frame/layout.ts'
import { storage, uintBitsToFloat, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { nativeScreen } from '../geometry/read.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { modernBlur, modernOcclusion } from '../../shaders/modern/occlusion/horizons.ts'
import { modernCopy, modernPresent, modernTemporal } from '../../shaders/modern/screen/resolve.ts'
import { modernWater } from '../../shaders/modern/water/surface.ts'
import {
  modernBloomDown,
  modernBloomUp,
  modernComposite,
  fogComposite,
  modernExposure,
} from '../../shaders/modern/meter/bloom.ts'
import { countLight, resolveLight } from '../../shaders/modern/compute/histogram.ts'
import type { RenderNode } from '../types.ts'
import { lightingNodes, linearForward } from './lighting/lighting.ts'
import { screenNode, type Screen } from '../passes/screen.ts'
import { finishScreen } from '../finish.ts'
import { candidate } from './candidates.ts'

import type { PassSettings } from '../../appearance/types.ts'
function histogram(owner: RenderOwner, first: RenderNode, last: RenderNode, image: string) {
  const empty = new Uint32Array(65)
  const bins = owner.buffer('histogram', 'storage', empty)
  const { width, height } = owner.targets.get('bloom-down-1').description
  const count = first.build,
    resolve = last.build
  const update = first.update
  const destroy = first.destroy
  first.update = (frame) => {
    bins.write(empty)
    update?.(frame)
  }
  first.destroy = () => {
    destroy?.()
    bins.destroy()
  }
  first.build = (context) => {
    context.compute(countLight(context.read(image) as TextureNode, bins.attribute, width, height))
    return count(context)
  }
  last.build = (context) => {
    context.compute(resolveLight(bins.attribute))
    const word = storage(bins.attribute, 'uint').toReadOnly().element(64)
    return { ...resolve(context), meter: vec4(uintBitsToFloat(word) as never) }
  }
  return { ...last, writes: [...last.writes, 'meter'] }
}

type View = FogView & SkyView
export function modernNodes(owner: RenderOwner, settings: PassSettings, view: View, library = false, shadowScale = 1) {
  const extra = linearForward(settings)
  const prepared = prepareFog(owner, settings, view)
  const nodes = lightingNodes(owner, { ...settings, extra }, view, shadowScale)
  atmosphere(owner, settings, view, nodes, prepared, view.scattering && skyNodes(owner, view.scattering))
  const { targets } = owner
  const { bloom, hdr } = settings
  const format = hdr ? 'rgba16float' : 'rgba8unorm'
  function add(screen: Screen, scale = 1, history = false) {
    targets.add(screen.output, { format, scale, history, filter: 'linear' })
    const replace = [modernOcclusion, modernBlur, modernTemporal, modernBloomDown, modernBloomUp].includes(
      screen.source,
    )
    if (view.orthographic && screen.source.features.includes('ORTHOGRAPHIC')) {
      screen.choice = { ...screen.choice, features: [...(screen.choice?.features ?? []), 'ORTHOGRAPHIC'] }
    }
    const row = library && replace ? candidate(screen, bloom) : screenNode(screen)
    nodes.push(row)
    return row
  }
  const image = resolveImage({ add, nodes, settings, view })
  finishFrame({ owner, nodes, settings, view, add }, image)
  return nodes
}

type Steps = {
  owner: RenderOwner
  nodes: RenderNode[]
  settings: PassSettings
  view: View
  add: (screen: Screen, scale?: number, history?: boolean) => RenderNode
}
function ambientLight(add: Steps['add'], { film, lights }: View, { ambientOcclusion, contactShadows }: PassSettings) {
  if (ambientOcclusion === 'off' && !contactShadows) return
  const features = ['NORMALS']
  if (contactShadows) features.push('CONTACT')
  if (ambientOcclusion === 'off') features.push('CONTACT_ONLY')
  const scale = ambientOcclusion === 'half' ? 0.5 : 1
  add(
    {
      name: 'ambient-occlusion',
      source: modernOcclusion,
      output: 'occlusion',
      inputs: {
        depth: 'depth',
        normals: 'normal',
        film,
        ...(contactShadows && { sun: lights.subarray(lightRows.sun.x, lightRows.sun.x + 4) }),
      },
      choice: { features, parameters: { steps: contactShadows } },
    },
    scale,
  )
  if (ambientOcclusion === 'off') return
  add({ name: 'blur-x', source: modernBlur, output: 'horizontal', inputs: { image: 'occlusion' } }, scale)
  add(
    {
      name: 'blur-y',
      source: modernBlur,
      output: 'ambient',
      inputs: { image: 'horizontal' },
      choice: { features: ['VERTICAL'] },
    },
    scale,
    true,
  )
}

export function waterChoice(settings: PassSettings) {
  return {
    features: settings.caustics ? ['CAUSTICS'] : [],
    parameters: { lights: settings.lights, waves: settings.waves },
  }
}
function resolveImage({ add, nodes, settings, view }: Omit<Steps, 'owner'>) {
  const { film, lights } = view
  const { ambientOcclusion, antiAliasing } = settings
  const occluded = ambientOcclusion !== 'off' || settings.contactShadows > 0
  ambientLight(add, view, settings)
  let image = 'colour'
  if (settings.refraction || occluded) {
    add({
      name: 'colour-copy',
      source: modernCopy,
      output: 'copy',
      inputs: occluded
        ? {
            image,
            normal: 'normal',
            occlusion: ambientOcclusion === 'off' ? 'occlusion' : 'ambient',
            ...(settings.contactShadows && { contact: 'occlusion' }),
          }
        : { image },
      choice: { features: occluded ? (settings.contactShadows ? ['OCCLUSION', 'CONTACT'] : ['OCCLUSION']) : [] },
    })
    image = 'copy'
  }
  if (settings.refraction) {
    const water = add({
      name: 'clear-and-water',
      source: view.fogShader?.(modernWater) ?? modernWater,
      output: 'water',
      inputs: { image, film, lights, depth: 'depth', shadows: 'shadows' },
      choice: waterChoice(settings),
    })
    const shade = water.build
    const copy = image
    nodes[nodes.length - 1] = {
      ...water,
      after: ['colour-copy'],
      writes: [copy, 'water'],
      build(context) {
        const overlay = context.scene({
          name: 'clear',
          ...(view.transparent && { scene: view.transparent }),
          colour: copy,
          draws: 'clear',
        })
        return { ...shade(context), [copy]: overlay[copy]! }
      },
    }
    image = 'water'
  }
  if (antiAliasing === 'temporal') {
    add(
      {
        name: 'temporal-aa',
        source: modernTemporal,
        output: 'resolved',
        inputs: {
          image,
          film,
          velocity: 'velocity',
          depth: 'depth',
          history: (context) => context.previous('resolved'),
        },
      },
      1,
      true,
    )
    image = 'resolved'
  }
  return image
}

function finishFrame({ owner, nodes, settings, view, add }: Steps, image: string) {
  const { targets } = owner
  const { film } = view
  const { exposure, bloom, hdr, antiAliasing } = settings
  const count = exposure === 'bloom-histogram' && bloom > 0 && owner.gpu.api === 'webgpu'
  const measured = count || exposure === 'reduction'
  if (measured) targets.add('meter', { format: 'rgba16float', size: { width: 1, height: 1 } })
  if (exposure === 'reduction')
    nodes.push(screenNode({ name: 'exposure', source: modernExposure, output: 'meter', inputs: { image } }))
  const start = nodes.length
  const glow = bloomChain(settings, image, add)
  if (count) nodes[nodes.length - 1] = histogram(owner, nodes[start]!, nodes.at(-1)!, image)
  const display = {
    format: 'rgba8unorm' as const,
    ...(view.dynamic &&
      !nativeScreen.get(owner) && {
        size: { width: owner.renderer.domElement.width, height: owner.renderer.domElement.height },
      }),
  }
  targets.add('screen', display)
  // Ink is display colour. Keep it out of history, exposure, bloom and the tone curve.
  const output = view.edges ? 'graded' : 'screen'
  function presentFrame(node: RenderNode) {
    nodes.push(node)
    if (view.edges) {
      targets.add(output, display)
      nodes.push(screenNode({ ...finishScreen(output, film, true, settings.outlineSeams), output: 'screen' }))
    }
    if (view.late) nodes.push(modernCards(nodes.at(-1)!.name, view.late, settings, film, measured, !!view.deband))
  }
  const features = view.deband ? ['DEBAND'] : []
  if (view.orthographic) features.push('ORTHOGRAPHIC')
  if (!hdr) {
    const fast = antiAliasing === 'fast'
    const linear = linearForward(settings)
    if (view.fogShader || linear) {
      const source = fogComposite(false, linear)
      const sky = {
        name: fast ? (view.fogShader ? 'sky-fog' : 'grade') : 'present',
        source: view.fogShader?.(source) ?? source,
        inputs: { image, film, depth: 'depth' },
        choice: { features },
        output: fast ? 'fogged' : output,
      }
      if (!fast) return presentFrame(screenNode(sky))
      targets.add(sky.output, { format: 'rgba8unorm', filter: 'linear' })
      nodes.push(screenNode(sky))
      image = sky.output
    }
    presentFrame(screenNode({ name: 'present', source: fast ? modernPresent : modernCopy, output, inputs: { image } }))
    return
  }
  const blanks: ReturnType<RenderOwner['texture']>[] = []
  function constant(name: string, level: number) {
    const picture = owner.texture(name, { format: 'rgba8unorm', width: 1, height: 1, use: ['read'] })
    picture.write(new Uint8Array([level, level, level, 255]))
    blanks.push(picture)
    return picture
  }
  const inputs = {
    image,
    film,
    glow: bloom ? glow : constant('no bloom', 0),
    meter: measured ? 'meter' : constant('unit exposure', 255),
  }
  const composite = screenNode({
    name: 'composite',
    source: view.fogShader?.(fogComposite(true)) ?? modernComposite,
    choice: { features },
    output,
    inputs: view.fogShader ? { ...inputs, depth: 'depth' } : inputs,
  })
  presentFrame({
    ...composite,
    destroy: () => {
      for (const picture of blanks) picture.destroy()
    },
  })
}
