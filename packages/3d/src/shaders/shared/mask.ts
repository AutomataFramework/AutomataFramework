import { attribute, Discard, Fn, varying, vec4 } from 'three/tsl'
import type { Node } from 'three/webgpu'
import type { ShaderSource } from '@automataframework/core/render'

import { attachment } from '../../geometry/attachment.ts'
const masks = attachment<ShaderSource, Map<string, ShaderSource>>()
/** Apply the same coverage to colour, owner and depth-only passes. */
export function maskPoint(source: ShaderSource, mode: 'clip' | 'discard' | undefined): ShaderSource {
  if (!mode) return source
  const variants = masks.get(source) ?? new Map<string, ShaderSource>()
  const held = variants.get(mode)
  if (held) return held
  const shader: ShaderSource = {
    ...source,
    get inputs() {
      return source.inputs
    },
    name: source.name + ' mask ' + mode,
    build(context) {
      const result = source.build(context)
      const visible = attribute<'float'>('visiblePoint', 'float')
      if (mode === 'clip')
        return { ...result, position: visible.greaterThan(0).select(result.position as Node<'vec4'>, vec4(0, 0, 2, 1)) }
      const coverage = varying(visible)
      return {
        ...result,
        colour: Fn(() => {
          Discard(coverage.lessThan(0.5))
          return result.colour as Node<'vec4'>
        })(),
      }
    },
  }
  variants.set(mode, shader)
  masks.set(source, variants)
  return shader
}
