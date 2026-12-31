import { defineConfig, devices } from '@playwright/test'

// A local Chromium override must never replace the browser bundled for a WebKit profile.
const launchOptions = process.env.AUTOMATA_CHROMIUM ? { executablePath: process.env.AUTOMATA_CHROMIUM } : {}

// The one Playwright config. A file named `*.spec.ts` runs here; `*.test.ts` runs in `bun test`.
export default defineConfig({
  testDir: 'packages',
  globalSetup: './scripts/playwright-setup-3d.ts',
  testMatch: '**/tests/**/*.spec.ts',
  // A test that waits on something that never comes fails in a minute with the line it waited on. The newcomer journey
  // packs and installs real packages, which takes a few minutes, so it asks for more time itself.
  timeout: 60_000,
  workers: 1,
  reporter: [['list']],
  use: {
    trace: 'off',
    actionTimeout: 15_000,
  },
  projects: [
    {
      name: 'small-phone',
      // Live content needs the dev server. The lighting budget sets all six viewport sizes itself.
      testIgnore: ['**/live-content.spec.ts', '**/radial-budget.spec.ts'],
      use: { ...devices['Pixel 5'], viewport: { width: 360, height: 640 }, browserName: 'chromium', launchOptions },
    },
    // The shell's own tests run on three profiles: a small phone, a tablet (WebKit, Safari's engine) and a computer.
    {
      name: 'tablet',
      testMatch: [
        '**/extensions/tests/journeys/director.spec.ts',
        '**/3d/tests/features/{stage,sound,shoulder,orbit,fade,touch-look,retro-light}.spec.ts',
        '**/3d/tests/journeys/pose-numbers.spec.ts',
        '**/world-builder/tests/clip-import/engines.spec.ts',
        '**/3d/tests/journeys/{figure,baked-figure}.spec.ts',
        '**/examples-3d/figure/tests/figure.spec.ts',
        '**/examples-3d/modern/tests/modern.spec.ts',
        '**/examples-3d/physics/tests/physics.spec.ts',
        '**/examples-3d/troupe/tests/troupe.spec.ts',
        '**/examples-3d/looks/tests/looks.spec.ts',
        '**/examples-3d/sectors/tests/sectors.spec.ts',
        '**/examples-3d/world/tests/world.spec.ts',
        '**/examples-3d/orbit/tests/orbit.spec.ts',
        '**/examples-3d/camera/tests/camera.spec.ts',
        '**/examples-3d/{pose,capsule}/tests/*.spec.ts',
        '**/characters/tests/{motion,author}.spec.ts',
        '**/examples-3d/props/tests/props.spec.ts',
        '**/worlds/tests/journeys/*.spec.ts',
        '**/sample-3d/tests/journeys/{walk,figure}.spec.ts',
        '**/physics/tests/journeys/physics.spec.ts',
        '**/shell/tests/journeys/ui-v2-{audit,frame,hud,menus,minimap,replay}.spec.ts',
        '**/shell/tests/journeys/{previews,skins,host,turn,online,join,join-controls,shell,settings,access,inputs,presets,cues,page,full-gate,menus,top-bar,controls-banner,remap-extras,layouts,device-sections,touch-editor,back,splash,palettes,letters,saves,save-cards,earlier-save,sound,touch-forgiving,small-screens,languages,menus-help,replay,save-replay,film-layer,game-speed,drop-downs,loading-tip,preload,episode-files,fill-the-screen,uncovered-view,action-hints,feel,extensions,items,market,wayfind,journal,difficulty,hud-count,hud-show,hud-words,game-pieces,credits,safe-start,notice-page,notice-page-sizes-1,notice-page-sizes-2}.spec.ts',
        // Core's sound runs on WebKit too: Safari wakes sound, ramps a gain and sets a speed in its own way (step 6).
        '**/core/tests/features/audio/{audio,effects,previews}.spec.ts',
        '**/core/tests/features/emitters/particles.spec.ts',
        // A game made with the starter is played, saved and loaded on all three profiles (C10).
        '**/tools/tests/journeys/newcomer.spec.ts',
      ],
      use: { ...devices['iPad (gen 7)'] },
    },
    {
      name: 'computer',
      testMatch: [
        '**/extensions/tests/journeys/director.spec.ts',
        '**/3d/tests/features/{stage,sound,shoulder,orbit,fade,touch-look,retro-light}.spec.ts',
        '**/3d/tests/journeys/pose-numbers.spec.ts',
        '**/3d/tests/journeys/{figure,baked-figure}.spec.ts',
        '**/examples-3d/figure/tests/figure.spec.ts',
        '**/examples-3d/modern/tests/modern.spec.ts',
        '**/examples-3d/physics/tests/physics.spec.ts',
        '**/examples-3d/troupe/tests/troupe.spec.ts',
        '**/examples-3d/looks/tests/looks.spec.ts',
        '**/examples-3d/sectors/tests/sectors.spec.ts',
        '**/examples-3d/world/tests/world.spec.ts',
        '**/examples-3d/orbit/tests/orbit.spec.ts',
        '**/examples-3d/camera/tests/camera.spec.ts',
        '**/examples-3d/{pose,capsule}/tests/*.spec.ts',
        '**/characters/tests/{motion,author}.spec.ts',
        '**/examples-3d/props/tests/props.spec.ts',
        '**/worlds/tests/journeys/*.spec.ts',
        '**/sample-3d/tests/journeys/{walk,figure}.spec.ts',
        '**/physics/tests/journeys/physics.spec.ts',
        '**/shell/tests/journeys/ui-v2-{audit,frame,hud,menus,minimap,replay}.spec.ts',
        '**/shell/tests/journeys/{previews,skins,host,turn,online,join,join-controls,shell,settings,access,inputs,presets,cues,page,full-gate,menus,things,top-bar,controls-banner,remap-extras,layouts,device-sections,touch-editor,back,splash,palettes,letters,saves,save-cards,earlier-save,sound,touch-forgiving,small-screens,languages,menus-help,replay,save-replay,film-layer,game-speed,drop-downs,debug-window,loading-tip,live-content,preload,episode-files,fill-the-screen,uncovered-view,action-hints,feel,extensions,items,market,wayfind,journal,difficulty,hud-count,hud-show,hud-words,game-pieces,credits,helpers-agree,safe-start,notice-page,notice-page-sizes-1,notice-page-sizes-2,notice-page-boards}.spec.ts',
        '**/3d/tests/features/blockout.spec.ts',
        '**/3d/tests/features/splat-surface/mixed.spec.ts',
        '**/2d/tests/features/draw/draw.spec.ts',
        '**/2d/tests/features/run/radial-budget.spec.ts',
        '**/tools/tests/journeys/newcomer.spec.ts',
      ],
      use: { browserName: 'chromium', viewport: { width: 1280, height: 720 }, launchOptions },
    },
    // The look check and the moves also run on a phone in WebKit, Safari's engine.
    {
      name: 'phone-webkit',
      testMatch: '**/shell/tests/journeys/{look,moves,helpers-agree,credits}.spec.ts',
      use: { ...devices['iPhone SE'] },
    },
  ],
})
