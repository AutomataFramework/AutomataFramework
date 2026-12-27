import { screenFinish } from '../../shaders/screen/outline.ts'
import type { Screen } from './screen.ts'

export function finishScreen(
  image: string,
  film: Float32Array,
  edges: boolean,
  seams = false,
  occlusion = false,
): Screen {
  const features = []
  if (occlusion) features.push('OCCLUSION')
  if (edges) features.push('EDGES')
  if (edges && seams) features.push('SEAMS')
  return {
    name: 'finish',
    source: screenFinish,
    output: 'finished',
    inputs: {
      image,
      depth: 'depth',
      ...(edges && { owners: 'owner', film }),
      ...(occlusion && { occlusion: 'occlusion' }),
    },
    choice: { features },
  }
}
