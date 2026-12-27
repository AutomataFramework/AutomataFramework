# Automata Framework

![Lantern Bay, a lit 2D scene](docs/guides/pictures/light-and-depth.png)

Build 2D and 3D web games in TypeScript with a fixed tick, editable scenes and replayable input.

```sh
npm create automata@preview
```

## Collect a coin in the yard

```ts
import {
  defineGame, distance2D, Events, isDown, observe, playSound, sharedDeepMap, win,
  type Renderer, type Simulation, type SimulationView,
} from '@automataframework/core'
import { drawCircle2D, module2D, placeOf2D, scene2D } from '@automataframework/2d'
import { startGame } from '@automataframework/shell'

const yard = sharedDeepMap('yard', {
  player: { x: 0, y: 0, speed: 2 },
  coin: { x: 0, y: 0 },
})

/** The places come from the scene file. Move the coin in an editor and it moves in the running game. */
function placeThings(simulation: Simulation) {
  const store = simulation.shared(yard)
  const scene = simulation.content(scene2D, 'yard')
  store.setKey('player', { ...store.get().player, ...placeOf2D(scene, 'player') })
  store.setKey('coin', placeOf2D(scene, 'coin'))
}

/** Only when somebody edits the yard. Any other edit leaves the player where they stand. */
function placeThingsAgain(simulation: Simulation, { ids }: { ids: readonly string[] }) {
  if (ids.includes('yard')) placeThings(simulation)
}

function movePlayer(simulation: Simulation) {
  const store = simulation.shared(yard)
  const { player } = store.get()
  const right = Number(isDown(simulation, 'right')) - Number(isDown(simulation, 'left'))
  store.setKey('player.x', player.x + right * player.speed)
}

function collectCoin(simulation: Simulation) {
  const { player, coin } = simulation.shared(yard).get()
  const playerHasCoin = distance2D(player, coin) < 16
  if (!playerHasCoin) return
  playSound(simulation, 'coin')
  win(simulation)
}

function drawYard(simulation: SimulationView, renderer: Renderer) {
  const { player, coin } = simulation.shared(yard).get()
  drawCircle2D(renderer, coin, 6, 'gold')
  drawCircle2D(renderer, player, 8, 'white')
}

startGame(
  defineGame({
    modules: [module2D()],
    shared: [yard],
    systems: {
      onStart: [placeThings],
      onTick: [movePlayer, collectCoin],
      onPrepare: [drawYard],
    },
    observers: [observe(Events.contentReloaded, placeThingsAgain)],
  }),
)
```

[Cheatsheet](docs/cheatsheet.md) · [Guides](docs/guides.md) · [Examples](examples/) · [3D examples](packages/examples-3d/) · [API](docs/api/) · [MIT licence](LICENSE) · [Contributing](CONTRIBUTING.md)
