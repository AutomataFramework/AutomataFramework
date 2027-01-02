import { defineConfig } from '@playwright/test'
import config from './playwright.config.ts'

export default defineConfig({
  ...config,
  projects: [
    {
      name: 'webkit-motion',
      testMatch: [
        '**/physics/tests/journeys/ragdoll.spec.ts',
        '**/3d/tests/journeys/moving-camera.spec.ts',
        '**/3d/tests/fixtures/mixes/record.spec.ts',
        '**/3d/tests/journeys/figure-live.spec.ts',
        '**/examples-3d/seams/tests/seams.spec.ts',
        '**/examples-3d/figure/tests/locomotion.spec.ts',
        '**/examples-3d/figure/tests/strands.spec.ts',
        '**/examples-3d/figure/tests/figure.spec.ts',
        '**/3d/tests/features/figure-draw/hair-cards.spec.ts',
        '**/3d/tests/features/sprites/*.spec.ts',
        '**/3d/tests/features/cameras/photo.spec.ts',
        '**/3d/tests/features/splat-surface/levels.spec.ts',
        '**/3d/tests/features/shaders/weather.spec.ts',
        '**/3d/tests/features/render-graph/late-cards.spec.ts',
        '**/examples-3d/modern/tests/modern.spec.ts',
        '**/examples-3d/looks/tests/{lighting,looks}.spec.ts',
        '**/2d/tests/features/run/composition.spec.ts',
        '**/2d/tests/features/run/radial-depth.spec.ts',
        '**/2d/tests/features/run/radial-light.spec.ts',
        '**/2d/tests/features/run/radial-beams.spec.ts',
        '**/2d/tests/features/run/radial-tiles.spec.ts',
        '**/2d/tests/features/run/radial-budget.spec.ts',
      ],
      use: { browserName: 'webkit' },
    },
    ...['webkit-3d', 'webkit-webgl2'].map((name) => ({
      name,
      testMatch: [
        '**/examples-3d/corners/tests/corners.spec.ts',
        '**/examples-3d/tinted-glass/tests/tinted-glass.spec.ts',
        '**/3d/tests/engine/bridge.spec.ts',
        '**/3d/tests/engine/dual-look.spec.ts',
        '**/3d/tests/vintage/pixel-grid.spec.ts',
        '**/3d/tests/features/render-graph/painted-light.spec.ts',
        '**/3d/tests/modern/sky.spec.ts',
        '**/3d/tests/modern/clock.spec.ts',
        '**/3d/tests/modern/fog.spec.ts',
        '**/3d/tests/modern/clouds.spec.ts',
        '**/examples-3d/world/tests/sustained.spec.ts',
        '**/examples-3d/figure/tests/faces.spec.ts',
      ],
      grep: new RegExp(
        'sustained play|M4A\\.1o|' +
          (name === 'webkit-3d' ? 'webgpu' : 'WebGL2 without float targets|webgl2') +
          ' (?:renders the outside fixture|tints the floor|shades baked corners|repeats the|Vintage fills|Vintage paints|time of day|clouds|froxel fog|keeps all eleven|renders a non-HDR|rebuilds the scattering)',
      ),
      use: { browserName: 'webkit' as const },
    })),
  ],
})
