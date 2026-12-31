import type { Page } from '@playwright/test'
import { keep } from '../notice-page.ts'

export const viewports = {
  'se-p': { width: 375, height: 667 },
  'se-l': { width: 667, height: 375 },
  box: { width: 640, height: 212 },
  desk: { width: 1280, height: 720 },
} as const
export type Frame = keyof typeof viewports
const zero = { top: 0, right: 0, bottom: 0, left: 0 }
export const insets = {
  'se-p': { ...zero, top: 47, bottom: 34 },
  'se-l': { top: 0, right: 47, bottom: 21, left: 47 },
  box: zero,
  desk: zero,
}

const tabs = ['inventory', 'map', 'journal', 'skills', 'shop'] as const
type SceneOptions = { frame: Frame; stress?: boolean; zeroInsets?: boolean }
type Scene = SceneOptions &
  ({ view: 'hud'; context: 'talk' | 'forge' | 'sign' } | { view: (typeof tabs)[number]; slots?: 24 })

const phones = ['se-p', 'se-l'] as const
const menus = (stress: boolean): Scene[] =>
  [...phones, 'desk' as const].flatMap((frame) => tabs.map((view) => ({ frame, view, stress })))

export const scenes: Scene[] = [
  ...([...phones, 'desk', 'box'] as const).map((frame) => ({ frame, view: 'hud', context: 'talk' }) as const),
  ...phones.map((frame) => ({ frame, view: 'hud', context: 'talk', stress: true }) as const),
  { frame: 'se-l', view: 'hud', context: 'forge' },
  { frame: 'se-l', view: 'hud', context: 'sign' },
  { frame: 'se-l', view: 'hud', context: 'talk', zeroInsets: true },
  ...menus(false),
  ...menus(true),
  { frame: 'se-l', view: 'inventory', slots: 24 },
]

export type ReplayScene = SceneOptions & {
  view: 'replay'
  state: 'ended' | 'playing' | 'saving'
  contrast?: 2
}

export const replayScenes: ReplayScene[] = [
  ...phones.flatMap((frame) =>
    (['ended', 'saving'] as const).map((state) => ({ frame, view: 'replay', state, stress: true }) as const),
  ),
  ...([...phones, 'desk'] as const).flatMap((frame) =>
    (['ended', 'saving'] as const).map((state) => ({ frame, view: 'replay', state }) as const),
  ),
  { frame: 'se-l', view: 'replay', state: 'ended', zeroInsets: true },
  { frame: 'se-p', view: 'replay', state: 'playing' },
  ...phones.map((frame) => ({ frame, view: 'replay', state: 'ended', contrast: 2 }) as const),
]

function applyInsets(sides: typeof zero) {
  function apply() {
    for (const [side, pixels] of Object.entries(sides))
      document.documentElement.style.setProperty('--automata-safe-' + side, pixels + 'px')
  }
  if (document.documentElement) apply()
  else document.addEventListener('DOMContentLoaded', apply, { once: true })
}

export async function setInsets(page: Page, frame: Frame, zeroInsets = false) {
  await page.evaluate(applyInsets, zeroInsets ? zero : insets[frame])
}

export async function prepareScene(page: Page, scene: Scene | ReplayScene) {
  await page.setViewportSize(viewports[scene.frame])
  await keep(
    page,
    scene.stress
      ? { language: 'es', textSize: 2, contrast: 2 }
      : { language: 'en', contrast: scene.view === 'replay' ? scene.contrast : undefined },
  )
  await page.addInitScript(applyInsets, scene.zeroInsets ? zero : insets[scene.frame])
}
