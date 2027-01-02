import { expect, test } from 'bun:test'
import { counts } from '../../scripts/check-line-budgets.ts'

// U1b tightens draw to 473. Other ceilings measured at e6d0facebd9a2afb499d8a712a17f86da4332e6f, before the engine split.
const ceilings = {
  'core/render/programs': 686,
  '3d/draw': 473,
  '3d/filters': 122,
  '3d/lens/filters': 200,
  '3d/global-light/probes': 300,
  '3d/global-light/screen': 300,
  '3d/look-engine/features': 150,
  '3d/look-engine/fit': 70,
  '3d/look-engine/state': 330,
  '3d/look-engine/graph': 180,
  '3d/look-engine/retro': 330,
  '3d/look-engine/physical': 330,
  '3d/shaders/retro/figures': 300,
  '3d/render-graph/stages': 481,
  '3d/look-definition': 160,
  '3d/stage/pipeline-select': 175,
  '3d/entries': 380,
  '3d/look-engine/presets': 45,
  '3d/stage': 391,
  '3d/stage/pipelines': 57,
  '3d/layer-leaks': 610,
  '3d/scene': 402,
  '3d/figure-content': 685,
  '3d/module': 642,
  'core/remote': 457,
  'world-builder/plan-compile': 485,
  'world-builder/navigation': 68,
}

test('the unified engine keeps each constrained module within its U1a line count', () => {
  const current = new Map(counts(process.cwd()).map(({ name, lines }) => [name, lines]))
  for (const [name, ceiling] of Object.entries(ceilings)) expect(current.get(name), name).toBeLessThanOrEqual(ceiling)
}, 30000)
