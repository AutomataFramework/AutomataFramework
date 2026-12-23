import { shaderPipeline3D } from '../../../src/stage/pipeline.ts'
import { type FramePipeline3D } from '../../../src/stage/pipeline.ts'
import { plainLook3D } from '../../../src/look/plain.ts'

import { isFigureBatch3D } from '@automataframework/3d/scene'

export function outfitPipeline(tag: object) {
  const plain = shaderPipeline3D(plainLook3D)
  const batches: { layer: number; mask: number }[] = []
  const pipeline: FramePipeline3D = {
    ...plain,
    name: 'outfit',
    draw(frame, shot, hooks) {
      batches.length = 0
      for (const batch of frame.solid.draws) {
        if (!isFigureBatch3D(batch) || batch.figure !== 'bird' || batch.tag !== tag)
          throw Error('The figure or its tag changed.')
        if (!batch.geometry.skin?.length || !batch.geometry.vertices.length || batch.joints.length !== 12)
          throw Error('The pipeline needs the skinned triangle and its joint.')
        if (batch.regionBuffer?.join() !== [0, batch.layer, 255].join())
          throw Error('The pipeline needs each point’s region in draw order.')
        batches.push({ layer: batch.layer, mask: batch.layerMask })
      }
      plain.draw(frame, shot, hooks)
    },
  }
  return { pipeline, batches }
}
