import { focusAndBloom } from '../../lens/focus/film.ts'
import { shaftPass, presentShafts, type ShaftView } from '../../shafts/node.ts'
import { motionPass } from '../../lens/motion/blur.ts'
import { capsuleBlock } from '../../shadows/capsule/visibility.ts'
import { screenLight } from '../../global-light/screen/bounce.ts'
import { reflectionNodes } from '../../reflections/screen/nodes.ts'
import type { View } from './lighting/lighting.ts'
import { filmCards } from '../cards/film.ts'
import { screenUV, storage, uintBitsToFloat, vec4 } from 'three/tsl'
import type { TextureNode } from 'three/webgpu'
import { nativeScreen } from '../geometry/read.ts'
import type { RenderOwner } from '@automataframework/core/render'
import { physicalBlur, physicalOcclusion } from '../../shaders/occlusion/horizons.ts'
import { filmCopy, filmPresent, filmTemporal } from '../../shaders/film/screen/resolve.ts'
import { filmBloomDown, filmBloomUp, filmComposite, fogComposite } from '../../shaders/film/meter/bloom.ts'
import { countLight, resolveLight } from '../../shaders/film/meter/histogram.ts'
import type { RenderNode } from '../types.ts'
import { screenNode, type Screen } from '../passes/screen.ts'
import { finishScreen } from '../finish.ts'
import { candidate } from './candidates.ts'
import type { PassSettings } from '../../appearance/types.ts'

function histogram(owner: RenderOwner, first: RenderNode, last: RenderNode, image: string) {
  const empty = new Uint32Array(65)
  const bins = owner.buffer('histogram', 'storage', empty)
  const { width, height } = owner.targets.get('bloom-down-1').description
  const { build: count, update, destroy } = first
  const resolve = last.build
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

type PostView = ShaftView &
  Pick<View, 'snapped' | 'orthographic' | 'edges' | 'outline' | 'dynamic' | 'deband' | 'late' | 'fogShader'> & {
    screen?: ((nodes: RenderNode[], image: string, late: NonNullable<View['late']>) => void) | undefined
    sun: Float32Array
    linear?: boolean
    water?: (add: Steps['add'], image: string) => string
  }
export function postStages(
  owner: RenderOwner,
  settings: PassSettings,
  view: PostView,
  nodes: RenderNode[],
  library = false,
) {
  const { targets } = owner
  const { bloom, hdr } = settings
  const format = hdr ? 'rgba16float' : 'rgba8unorm'
  function add(screen: Screen, scale = 1, history = false) {
    targets.add(screen.output, { format, scale, history, filter: 'linear' })
    const replace = [physicalOcclusion, physicalBlur, filmTemporal, filmBloomDown, filmBloomUp].includes(screen.source)
    if (view.orthographic && screen.source.features.includes('ORTHOGRAPHIC')) {
      screen.choice = { ...screen.choice, features: [...(screen.choice?.features ?? []), 'ORTHOGRAPHIC'] }
    }
    const row = library && replace && !screen.inputs.shafts ? candidate(screen, bloom) : screenNode(screen)
    nodes.push(row)
    return row
  }
  const steps = { owner, add, nodes, settings, view }
  const shafts = shaftPass(settings, view)
  if (shafts) add(shafts, 0.5)
  const image = resolveImage(steps, !!shafts)
  if (view.screen) view.screen(nodes, image, view.late!)
  else finishFrame(steps, image)
  if (shafts && settings.antiAliasing !== 'temporal') presentShafts(nodes)
  return nodes
}

export type Steps = {
  owner: RenderOwner
  nodes: RenderNode[]
  settings: PassSettings
  view: PostView
  add: (screen: Screen, scale?: number, history?: boolean) => RenderNode
}
function ambientLight(add: Steps['add'], { film, sun }: PostView, settings: PassSettings) {
  const { ambientOcclusion, contactShadows, capsuleShadows, reflections } = settings
  const capsules = capsuleBlock(capsuleShadows, sun)
  if (ambientOcclusion === 'off' && !contactShadows && !capsules) return
  const features = ['NORMALS']
  if (contactShadows || capsules) features.push('CONTACT')
  if (ambientOcclusion === 'off') features.push('CONTACT_ONLY')
  else if (reflections === 'screen') features.push('REFLECTIVE')
  const scale = ambientOcclusion === 'half' ? 0.5 : 1
  const node = add(
    {
      name: 'ambient-occlusion',
      source: capsules?.source ?? physicalOcclusion,
      output: 'occlusion',
      inputs: {
        depth: 'depth',
        normals: 'normal',
        ...(capsules && { capsules: capsules.data, owners: 'owner' }),
        film,
        ...((contactShadows || capsules) && { sun }),
      },
      choice: { features, parameters: { steps: contactShadows } },
    },
    scale,
  )
  capsules?.bind(node)
  if (ambientOcclusion === 'off') return
  add({ name: 'blur-x', source: physicalBlur, output: 'horizontal', inputs: { image: 'occlusion' } }, scale)
  add(
    {
      name: 'blur-y',
      source: physicalBlur,
      output: 'ambient',
      inputs: { image: 'horizontal' },
      choice: { features: ['VERTICAL'] },
    },
    scale,
    true,
  )
}

function resolveImage({ owner, add, nodes, settings, view }: Steps, shafts: boolean) {
  const { film } = view
  const { ambientOcclusion, antiAliasing } = settings
  const screen = view.retro && view.screen
  const direct = settings.contactShadows > 0 || (!screen && settings.capsuleShadows > 0)
  const occluded = ambientOcclusion !== 'off' || direct
  if (!screen) ambientLight(add, view, settings)
  let image = settings.reflections === 'screen' ? reflectionNodes(owner, nodes, view, settings) : 'colour'
  if (settings.refraction || occluded) {
    add({
      name: 'colour-copy',
      source: filmCopy,
      output: 'copy',
      inputs: {
        image,
        ...(occluded && {
          normal: 'normal',
          occlusion: ambientOcclusion === 'off' ? 'occlusion' : 'ambient',
          ...(direct && { contact: 'occlusion' }),
        }),
      },
      choice: { features: occluded ? (direct ? ['OCCLUSION', 'CONTACT'] : ['OCCLUSION']) : [] },
    })
    image = 'copy'
  }
  if (settings.refraction) image = view.water!(add, image)
  if (!view.screen) image = screenLight(owner, settings, nodes, image, view.orthographic, film)
  if (antiAliasing === 'temporal') {
    add(
      {
        name: 'temporal-aa',
        source: filmTemporal,
        choice: { features: [...(view.snapped ? ['SNAPPED_HISTORY'] : []), ...(shafts ? ['SHAFTS'] : [])] },
        output: 'resolved',
        inputs: {
          image,
          film,
          ...(shafts && { shafts: 'shafts' }),
          velocity: 'velocity',
          depth: 'depth',
          history: (context) => context.previous('resolved'),
          ...(view.snapped && { owner: 'owner', priorOwner: (context) => context.previous('owner') }),
        },
      },
      1,
      true,
    )
  }
  const deferredSky = !!screen && !view.orthographic && settings.sky === 'gradient' && settings.clouds === 'off'
  return motionPass(add, antiAliasing === 'temporal' ? 'resolved' : image, settings.motionBlur, deferredSky)
}

export function filmMeter(owner: RenderOwner, { exposure, bloom }: PassSettings) {
  if (exposure === 'reduction') return exposure
  if (exposure === 'bloom-histogram' && bloom > 0 && owner.gpu.api === 'webgpu') return exposure
  return undefined
}

function finishFrame({ owner, nodes, settings, view, add }: Steps, resolved: string) {
  const { targets } = owner
  const { film } = view
  const { bloom, hdr, antiAliasing } = settings
  const exposure = filmMeter(owner, settings)
  const { focused, glow, measured, start } = focusAndBloom(owner, nodes, settings, add, resolved, exposure)
  if (exposure === 'bloom-histogram') nodes[nodes.length - 1] = histogram(owner, nodes[start]!, nodes.at(-1)!, resolved)
  const canvas = view.dynamic && !nativeScreen.get(owner) ? owner.renderer.domElement : undefined
  const display = {
    format: 'rgba8unorm' as const,
    ...(canvas && { size: { width: canvas.width, height: canvas.height } }),
  }
  targets.add('screen', display)
  // Ink is display colour. Keep it out of history, exposure, bloom and the tone curve.
  const output = view.edges ? 'graded' : 'screen'
  function presentFrame(node: RenderNode) {
    nodes.push(node)
    if (view.edges) {
      targets.add(output, display)
      nodes.push(
        screenNode({
          ...finishScreen(output, film, true, settings.outlineSeams, false, undefined, false, view.outline),
          output: 'screen',
        }),
      )
    }
    if (view.late) nodes.push(filmCards(nodes.at(-1)!.name, view.late, settings, film, measured, !!view.deband))
  }
  const features = view.deband ? ['DEBAND'] : []
  if (view.orthographic) features.push('ORTHOGRAPHIC')
  if (!hdr) {
    let image = resolved
    const fast = antiAliasing === 'fast'
    const linear =
      view.linear ?? (antiAliasing === 'temporal' || settings.ambientOcclusion !== 'off' || settings.contactShadows > 0)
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
    // filmCopy loads by pixel coordinate. A smaller input needs normalized display coordinates.
    if (!fast && canvas && (targets.width < canvas.width || targets.height < canvas.height))
      return presentFrame({
        name: 'present',
        reads: [image],
        writes: [output],
        build: ({ read }) => ({ [output]: vec4((read(image) as TextureNode).sample(screenUV).rgb, 1) }),
      })
    presentFrame(screenNode({ name: 'present', source: fast ? filmPresent : filmCopy, output, inputs: { image } }))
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
    image: focused,
    film,
    glow: bloom ? glow : constant('no bloom', 0),
    meter: measured ? 'meter' : constant('unit exposure', 255),
  }
  const composite = screenNode({
    name: 'composite',
    source: view.fogShader?.(fogComposite(true)) ?? filmComposite,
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
