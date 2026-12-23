# Changelog

## Unreleased

### A-10a · Smooth motion between ticks

- The shell blends moving things on fast screens. Pass a point or entity to 2D draws and keep a stable placement or owner for 3D draws. Give each copy of a figure its own entity or a distinct `owner`. For a jump such as a portal, call `simulation.trigger(Events.teleported, undefined)` to draw the new places immediately.
- Custom hosts can pass `mode` to `startLoop` and report a waiting or frozen tick from `step`. Call `renderer.beforeTick(simulation)` before stepping and pass the draw callback's share to `drawFrame`. Omit it for a capture of the newest tick.

<!-- Public API: 99a587f631070fb6990037a8f5ef972cffc97899e28791bf2100bcc33445289b -->

### A-10 · Start 3D games with a renderer module

- Replace `openStage3D`, `run3D` and `startGame(game, { stage })` with `modules: [module3D({ looks: [plainLook3D()] })]` on the game definition and `startGame(game)`. Remove the gallery's `studioShell`, `bothLooks` and their manifest extension entries. The module registers the 3D content kinds. To override asset loading, pass `startGame(game, { read })` with an async path-to-Blob reader.
- Call `plainLook3D()`, `vintageLook3D()` or `modernLook3D()` and list the results in `looks`. The latter two come from `/3d/vintage` and `/3d/modern`. Use a scene ID for `scene` and a preset name or content ID for `look`. Move preset overrides into the manifest's `look3D` or call `renderer.shared(render3D).setLook(changes)`.
- Remove `FramePipeline3D`, `framePipeline3D`, `pipelineSwitch3D`, `vintageCorePipeline3D` and `modernPhase1aPipeline3D`. The factories return opaque `LookDefinition3D` values. Replace frame wrappers with `beforeDraw3D(draws, renderer)` and use `FigureDraw3D.setColours` to recolour regions. Submit moving shadows with `drawContactPool3D(renderer, pool)` each frame. Use the factory's `ready` callback for live look controls. Pass `inspection3D().look` directly in `looks` and await `vintageInspection3D`.
- Move `Stage3D.draw` and game draw callbacks to `onPrepare(simulation, renderer)` or `onDraw(renderer)`. Pass `renderer` first to `clear3D`, `camera3D`, `light3D`, `beautify3D`, `drawBox3D`, `drawPlane3D`, `drawCapsule3D`, `drawModel3D`, `drawScene3D`, `drawLandingMark3D`, `drawPuff3D`, `drawFigure3D`, `listenFromShot3D` and core's `listenFrom3D`. To check the same listener, pass the renderer to `hasListener3D`. For figures, pass an entity or pose, change `color: 0xffeedd` to `colour: '#ffeedd'` and use an object for `tag`.
- For low-level renderers, import `openBackend3D`, `meshSurface3D`, `splatSurface3D`, `resources3D`, `uniformPool3D`, `boneRowsGLSL`, `boneRowsWGSL`, `boneRowPool3D` and `BoneRowPool3D` from `@automataframework/3d/gpu` inside renderer setup. Game definitions can now load in plain Node.

<!-- Public API: c4d1c98e2c9f8ba85f2521b7dac419278bcda07540f4668fcad7b22d553ff3a8 -->

### A-09 · 3D lighting imports

- Remove `@automataframework/vintage-3d` and `@automataframework/modern-3d` from your dependencies.
  Install `@automataframework/3d` and change the two import paths to
  `@automataframework/3d/vintage` and `@automataframework/3d/modern`, respectively.
  Keep the same exported names. Import only the looks your game uses.

<!-- Public API: a52151ce2584069f504a4032754e4879d57a4eff9e6b2a7c962b30ce13d06b58 -->

### A-08 · Breaking changes to 2D games and stage quality

- Replace `openStage2D` and the bare 2D `run` loop with `defineGame({ modules: [module2D()] })`.
  Import `defineGame` from `@automataframework/core` and `module2D` from `@automataframework/2d`.
  Start the game with `startGame(game)` from `@automataframework/shell`. Pass `pixelArt` or
  `canvas` to `module2D` if needed. Read the stage with `renderer.shared(stage2D)`.
- Move drawing into `systems.onPrepare` callbacks that receive `(simulation, renderer)`.
  Pass the renderer first, as in `drawRect2D(renderer, x, y, width, height, color)` and
  `view2D(renderer)`. You can pass an entity or a point in place of the two coordinates.
  The module draws entities automatically. Remove manual registrations of `drawSet2D`.
- Replace `stage.quality(2)` with `stage.looks?.setQuality('medium')`. Custom stages expose
  supported names through `stage.looks.qualities()`. The names are `low`, `medium`, `high`
  and `ultra`. Saved levels 1, 2 and 3 still load as low, medium and high.

<!-- Public API: 64a7e4aa177117b6d578bf416a0b6af2851acba5af2c18ed9f9ef18ef4e813cd -->
