/// <reference types="vite/client" />
import { z } from 'zod'

export const themeStyles = ['base', 'modern', 'retro'] as const
export type ThemeStyle = (typeof themeStyles)[number]

const names =
  'ink,ink-2,ink-3,warn,accent,on-accent,hud-solid,on-solid,on-solid-2,solid-frame,r-key,r-ctl,r-card,r-menu,r-pill,r-round,smooth,icon-render,hud-bg,hud-bg-strong,hud-line,hud-frame,hud-blur,hud-text-shadow,objective-bg,objective-frame,caption-bg,caption-frame,caption-timer,slot-frame,stick-bg,stick-frame,knob-bg,knob-shadow,jump-bg,jump-frame,key-bg,key-ink,key-frame,key-acc-bg,key-acc-ink,key-acc-frame,overlay,menu-bg,menu-blur,hair,menu-frame,sheet-frame,menu-outline,menu-outline-offset,menu-map,fill-0,fill-1,fill-2,tile-frame,tile-empty-frame,sel-frame,row-sel-frame,chip-on-frame,sel-ring,tab-on-ink,tab-on-bg,rail-on-bg,tab-line,btn-frame,quiet-frame,float-bg,float-on-bg,float-frame,node-bg,node-label-bg,map-line,map-node,map-node-ring,reticle,brk-t,reticle-glow,tile-mark,row-mark,tab-mark,node-mark,btn-reticle,btn-ptr,tab-glow,menu-sheen,menu-bevel,menu-ticks,notch-hud,notch-menu,panel-sheen,edge-scrim,key-face,cta-sheen,solid-face,jump-face,stick-face,stick-notch,knob-face,well,ico-well,pip-food,pip-gear,pip-coin,pip-rare,pip-turn,pip-frame,count-shadow,objective-mark,objective-glow,glint,glint-glow,timer-paint,timer-glow,owned-core,owned-frame,locked-bg,locked-frame,pulse,edge-lit,edge-glow,edge-live,edge-dim,map-grid,map-tick,map-compass,map-route,map-route-under,map-goal,map-goal-line,map-goal-ring,beacon,beacon-ring,beacon-glow,glass,tick-c,paper,navy,gold,window,map-floor,map-solid,map-wall,map-door,map-room-label,map-fog,map-fog-edge,map-cone,map-player,map-player-line'

type TokenNames<List extends string, Parsed extends string[] = []> = List extends `${infer First},${infer Rest}`
  ? TokenNames<Rest, [...Parsed, `--${First}`]>
  : readonly [...Parsed, `--${List}`]

export function namesFromCss(css: string): readonly string[] {
  return css.split('}', 1)[0]!.match(/--[a-z0-9-]+(?=\s*:)/g)!
}

// Vite defines PROD for both development and production. Node and Bun can read the schema without a CSS loader.
function readNames(): readonly string[] {
  if (typeof import.meta.env?.PROD === 'boolean') {
    const styles = import.meta.glob<string>('./themes.css', { eager: true, query: '?inline', import: 'default' })
    return namesFromCss(styles['./themes.css']!)
  }
  return names.split(',').map((name) => '--' + name)
}

export const tokenNames = readNames() as TokenNames<typeof names>
export const tokenName = z.enum(tokenNames)
