import type { ShaderContext } from '@automataframework/core/render'
import type { Scalar, Triple } from './records.ts'

type Fog = (
  film: { fogDensity: Scalar; fogColour: Triple; fogFalloff?: Scalar },
  rgb: Triple,
  eye: Triple,
  point: Triple,
  direct?: Triple,
) => Triple

export function fogReader(context: ShaderContext): Fog | undefined {
  return (context as ShaderContext & { fog?: Fog }).fog
}
