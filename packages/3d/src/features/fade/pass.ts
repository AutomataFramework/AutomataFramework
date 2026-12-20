import type { DrawList3D, FrameTargets3D } from '../draw-list/list.ts'

export function fadePass3D(targets: Pick<FrameTargets3D, 'drawFaded'>, objects: DrawList3D['faded']) {
  if (objects.length)
    targets.drawFaded(
      objects.toSorted((first, second) => second.distance - first.distance || first.owner - second.owner),
    )
}

export function postSolid3D(after?: (targets: FrameTargets3D, frame: DrawList3D) => void) {
  return (targets: FrameTargets3D, frame: DrawList3D) => {
    fadePass3D(targets, frame.faded)
    after?.(targets, frame)
  }
}
