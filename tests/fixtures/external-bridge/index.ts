import type { Module } from '@automataframework/core'
import { marks, sparks } from './marks.ts'

const sample: Module = {
  name: 'sample',
  offers: { nodes: ['sample.edge'], shaders: ['sample.lines'] },
  presentationFlags: [sparks],
  build(engine) {
    engine.shared(marks)
  },
}
export default sample
