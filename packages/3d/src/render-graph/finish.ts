import { screenFinish, makeRetroFinish, retroFinish } from '../shaders/screen/outline.ts'
import defaults from '../shaders/screen/defaults.json' with { type: 'json' }

const { inkColour, share, length } = defaults.outline
type Outline = import('../appearance/types.ts').LookSettings['outline']
export function outlineChoice(features: string[], style?: Outline) {
  if (!style) return { features }
  const { colour = inkColour, depthShare = share, depthFloor = length } = style
  return { features, parameters: { ink: Number.parseInt(colour.slice(1), 16), depthShare, depthFloor } }
}

export function finishScreen(
  image: string,
  film: Float32Array,
  edges: boolean,
  seams = false,
  occlusion = false,
  grid?: Float32Array,
  capsules = false,
  outline?: Outline,
) {
  const features = []
  if (occlusion) features.push('OCCLUSION')
  if (capsules) features.push('CAPSULES')
  if (edges) features.push('EDGES')
  if (edges && seams) features.push('SEAMS')
  return {
    name: 'finish',
    source: grid ? (edges || capsules ? makeRetroFinish(features) : retroFinish) : screenFinish,
    output: 'finished',
    inputs: {
      image,
      ...(grid && { grid }),
      depth: 'depth',
      ...(edges && { owners: 'owner', film }),
      ...(capsules && { normal: 'normal' }),
      ...(occlusion && { occlusion: 'occlusion' }),
    },
    choice: outlineChoice(grid ? ['LINE_DISTANCE'] : features, outline),
  }
}
