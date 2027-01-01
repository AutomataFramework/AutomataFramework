import { screenNode } from '../../render-graph/passes/screen.ts'
import { strongDeband } from '../../shaders/screen/lens.ts'

export function debandNode() {
  return screenNode({ name: 'deband', output: 'deband', source: strongDeband, inputs: { picture: 'screen' } })
}
