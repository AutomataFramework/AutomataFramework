export const stickAxes = ['horizontal', 'vertical'] as const
export type StickAxis = (typeof stickAxes)[number]

const horizontal = ['left', 'right'] as const
const vertical = ['up', 'down'] as const
const allDirections = [...horizontal, ...vertical] as const

/**
 * The direction order for each group of keys bound to a stick.
 * @param action - Stick action to expand.
 */
export function stickDirections(action: { axis?: StickAxis | undefined }): readonly (typeof allDirections)[number][] {
  if (action.axis === 'horizontal') return horizontal
  if (action.axis === 'vertical') return vertical
  return allDirections
}
