import { screenFinish, makeRetroFinish, retroFinish } from '../shaders/screen/outline.ts'

export function finishScreen(
  image: string,
  film: Float32Array,
  edges: boolean,
  seams = false,
  occlusion = false,
  grid?: Float32Array,
  capsules = false,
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
    choice: { features: grid ? ['LINE_DISTANCE'] : features },
  }
}
