import { module2D } from '@automataframework/2d'
import { lightModule2D } from '@automataframework/2d/light'
import { createFeel, defineGame } from '@automataframework/core'
import {
  drawCanopy,
  drawEmbers,
  drawFloor,
  drawGuide,
  drawLight,
  drawPoints,
  drawShades,
  drawThreads,
  drawWick,
  lightGlade,
} from './draw.ts'
import { flyEmbers } from './ember.ts'
import { clearShown, passNight, sendShades, startNight } from './night.ts'
import { cutThreads, moveShades, touchShades } from './shades.ts'
import { closing, ember, night, rising, shade } from './things.ts'

// Fly an ember, loop its thread round the shades, and keep the wick alight until dawn.
export const game = defineGame({
  modules: [module2D({ scene: 'glade', shading: 'lit' }), lightModule2D(), createFeel()],
  shared: [night],
  traits: [ember, shade, closing, rising],
  systems: {
    onStart: [startNight],
    onTick: [flyEmbers, moveShades, cutThreads, touchShades, sendShades, passNight, clearShown],
    onPrepare: [
      lightGlade,
      drawFloor,
      drawWick,
      drawLight,
      drawGuide,
      drawThreads,
      drawShades,
      drawEmbers,
      drawCanopy,
      drawPoints,
    ],
  },
})
