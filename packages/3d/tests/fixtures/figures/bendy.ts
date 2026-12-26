import { figure } from '../../../src/scene.ts'
export const bendyFigure = figure({
  format: 1,
  kind: 'figure3D',
  id: 'bendy',
  model: 'body',
  surface: 'mesh',
  clips: [{ name: 'wave', clip: 'Wave', loop: false }],
})
