import { z } from 'zod'
import type { StartOptions } from '@automataframework/shell'
import Piece from './Piece.svelte'
import Panel from './Panel.svelte'
import Buttons from './Buttons.svelte'
const name = 'atlas'
const show = { when: ['always'] }
export const extensionOptions = {
  extensions: [
    {
      name,
      hudItems: { compass: z.object({ type: z.literal('compass'), direction: z.string() }) },
      tabs: { routes: z.object({ type: z.literal('routes'), id: z.string(), label: z.string() }) },
    },
  ],
  ui: [
    {
      name,
      hudItems: { compass: { component: Piece, show } },
      tabs: { routes: Panel },
      screens: { atlas: Panel },
      overlays: [{ id: 'atlas', component: Buttons, show }],
    },
  ],
} satisfies StartOptions
