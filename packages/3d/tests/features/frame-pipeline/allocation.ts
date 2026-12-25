import { openRenderOwner } from '@automataframework/core/render'
export async function allocation() {
  const owner = await openRenderOwner(document.createElement('canvas'))
  const counts = [owner.bytes().buffers]
  const buffer = owner.buffer('allocation', 'vertex', new Float32Array(128))
  counts.push(owner.bytes().buffers)
  buffer.destroy()
  counts.push(owner.bytes().buffers)
  await owner.destroy()
  return { kind: owner.gpu.api, counts }
}
