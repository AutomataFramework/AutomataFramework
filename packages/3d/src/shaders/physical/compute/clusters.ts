import { physicalLightSlots } from '../frame/slots.ts'
import { Fn, If, Loop, dot, float, instanceIndex, int, storage, uint, vec3 } from 'three/tsl'
import type { BufferAttribute } from 'three/webgpu'

// One invocation owns a complete cell, including every word of its membership mask.
export function lightClusters(records: BufferAttribute, grid: BufferAttribute, limit: number, orthographic = false) {
  const buffer = storage(records, 'vec4').toReadOnly()
  const lights = physicalLightSlots((index) => buffer.element(index))
  const output = storage(grid, 'uint')
  const words = Math.ceil(limit / 32)
  return Fn(() => {
    const cell = int(instanceIndex)
    const index = vec3(float(cell.mod(16)), float(cell.div(16).mod(16)), float(cell.div(256)))
      .mul(2)
      .sub(15)
    const centre = orthographic ? index.mul(lights.cellSize).mul(0.5) : index.add(lights.eye)
    Loop(words, ({ i: word }) => {
      const mask = uint(0).toVar()
      const first = word.mul(32).toVar()
      Loop({ start: first, end: int(float(first).add(32).min(lights.pointCount)) }, ({ i: lamp }) => {
        const point = lights.pointLight(lamp).positionRange
        const delta = orthographic
          ? lights.relative(point.xyz).sub(centre).abs().sub(lights.cellSize.mul(0.5)).max(vec3(0))
          : point.xyz.sub(centre).abs().sub(1).max(vec3(0))
        If(dot(delta, delta).lessThan(point.w.mul(point.w)), () => {
          mask.assign(mask.bitOr(uint(1).shiftLeft(uint(lamp.mod(32)))))
        })
      })
      output.element(cell.mul(words).add(word)).assign(mask)
    })
  })()
    .compute(4096)
    .setName('modern light clusters ' + limit + (orthographic ? ' ORTHOGRAPHIC' : ''))
}
