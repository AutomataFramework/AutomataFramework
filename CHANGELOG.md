# Changelog

## Unreleased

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
