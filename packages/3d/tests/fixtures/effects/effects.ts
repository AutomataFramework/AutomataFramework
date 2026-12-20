import { effects3D } from '../../../src/scene.ts'
export const effects = effects3D({
  format: 1,
  id: 'effects',
  kind: 'effects3D',
  materials: {
    brass: { color: '#c9a24a', shine: 0.6 },
    ember: { color: '#ffb060', glow: 1 },
  },
  lightings: {
    'quay-dusk': { mode: 'retro', level: 0.42, sun: 0.7, direction3D: { x: 0.4, y: 0.8, z: 0.4 }, tint: '#ffd9b0' },
    'arch-shade': { mode: 'retro', level: 0.22, sun: 0 },
    'hall-lamps': { mode: 'modern', ambient: 0.1 },
  },
  lamps: {
    lantern: { kind: 'point', color: '#ffb060', strength: 1.4, radius: 6, flicker: 0.15 },
    beam: { kind: 'spot', color: '#fff4d6', strength: 2, radius: 12, cone: 28 },
  },
  particles: {
    sparks: {
      count: 24,
      life: 0.6,
      size: 0.06,
      speed: { least: 1.5, most: 3 },
      spread: 35,
      direction3D: { x: 0, y: 1, z: 0 },
      gravity: -6,
      colors: ['#ffd27a', '#ff7a3c'],
      material: 'ember',
      fade: 'shrink',
      lessMotion: 'still',
      seed: 7,
    },
  },
  grades: {
    dusk: { gain: '#ffe6cc', lift: '#0a1020', saturation: 0.9, contrast: 1.05 },
    dawn: { gain: '#fff2e0', saturation: 1.1 },
  },
  screens: { crt: { grain: 0.25, dither: 0.5, scanlines: 0.15 } },
  levels: { harbour: { grade: 'dusk', screen: 'crt' }, roof: { grade: 'dawn' } },
})
