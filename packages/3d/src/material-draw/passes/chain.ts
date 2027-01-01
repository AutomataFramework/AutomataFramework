import type { InputValue, ShaderSource } from '@automataframework/core/render'
import { attachment } from '../../geometry/attachment.ts'
import type { Batch } from '../../geometry/batches.ts'
import type { DrawList } from '../../draw/list.ts'
import type { Material } from '../../materials/material.ts'
import { linkedSurface } from '../../surfaces/finishes.ts'
import { spriteBatch } from '../../sprites/batch.ts'

type Entry = {
  material: Material
  custom?: {
    source: ShaderSource
    fields: readonly { name: string; start: readonly number[] }[]
    inputs: Record<string, InputValue>
  }
}
export type Library = ReadonlyMap<string, Entry>
export const passOf = attachment<
  Batch,
  { entry: Entry; linked: boolean; order?: number; inputs: Record<string, InputValue> }
>()

export function materialChain(entries: Library, first: Entry, limit: number) {
  const chain = [first]
  let next = first.material.nextPass
  while (next) {
    const entry = entries.get(next)
    if (!entry || chain.includes(entry)) break
    if (chain.length > Math.min(3, limit)) return { chain, dropped: true }
    chain.push(entry)
    next = entry.material.nextPass
  }
  return { chain, dropped: false }
}

export function expandPasses(list: DrawList, entries: Library, limit: number, budget: number) {
  const groups = [list.solid, ...list.faded, ...(list.late ?? [])]
  let remaining = budget - groups.reduce((count, group) => count + group.draws.length, list.raw?.length ?? 0)
  let dropped = false
  const originals = groups.map((group) => group.draws)
  function expand(batch: Batch) {
    const first = batch.material && entries.get(batch.material)
    if (!first || spriteBatch.get(batch) || batch.geometry.shadowOnly) return batch
    const { material } = first
    const result = materialChain(entries, first, Math.min(remaining, limit))
    dropped ||= result.dropped
    if (
      result.chain.length === 1 &&
      !material.grow &&
      !material.depth &&
      (!material.faces || material.faces === 'front')
    )
      return batch
    remaining -= result.chain.length - 1
    const order = result.chain.some((item) => item.material.stencil) ? (material.stencil?.order ?? 0) : undefined
    const block = new Float32Array(16)
    const values = new Map<string, Float32Array>()
    let offset = 0
    return result.chain.map((entry, index) => {
      const linked = index > 0
      const draw = Object.assign({}, batch)
      if (linked) {
        delete draw.picture
        delete draw.shading
        Object.assign(draw, linkedSurface(batch.uniforms, entry.material))
      }
      const inputs: Record<string, InputValue> = {}
      for (const [key, value] of Object.entries(entry.custom?.inputs ?? {})) inputs['pass_' + key] = value
      for (const { name, start } of entry.custom?.fields ?? []) {
        if (!values.has(name)) {
          const raw = batch.instanceUniforms?.[name] ?? start
          const numbers = typeof raw === 'number' ? [raw] : raw
          if (numbers.length !== start.length || offset + numbers.length > 16)
            throw Error('Invalid instance field ' + name)
          block.set(numbers, offset)
          values.set(name, block.subarray(offset, offset + numbers.length))
          offset += numbers.length
        }
        const value = values.get(name)!
        if (value.length !== start.length) throw Error('Inconsistent instance field ' + name)
        inputs['pass_' + name] = value
      }
      passOf.set(draw, { entry, linked, inputs, ...(order !== undefined && { order }) })
      return draw
    })
  }
  for (const group of groups) group.draws = group.draws.flatMap(expand)
  return {
    dropped,
    release() {
      groups.forEach((group, index) => {
        group.draws = originals[index]!
      })
    },
  }
}
