import type { FigureDeformer } from '@automataframework/3d'

/** Curl the selected part toward its hinge in model space. */
export const bend: FigureDeformer = {
  id: 'score.bend',
  stage: 'afterSkin',
  order: 10,
  node(point) {
    const reach = point.position.x.max(0)
    const raised = point.position.add(point.normal.mul(reach.mul(reach).mul(0.2)))
    return { ...point, position: point.region.equal(1).select(raised, point.position) }
  },
}
