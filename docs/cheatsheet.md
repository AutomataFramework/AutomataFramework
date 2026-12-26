# Game cheatsheet

Each line is an example. Use simulation calls during a tick and drawing calls in a renderer.
The examples assume the named pictures, sounds, scenes and camera settings are in your game.

```ts
import { startGame } from '@automataframework/shell'
import { defineGame, shared, trait, relation, position2D, group, event, observe, Events, isDown, wasPressed,
  takePress, heldTicks, stick, random, win, lose, timerAfter, timerDone, gameTick, startTween, startTimeline,
  startScene, stopScene, playSound, playMusic, popup, notice, hint, picking, distance2D, distance3D,
  createImageColour, createImageGradient, createImageChecked, createImageNoise, type Simulation, type SimulationView,
  type Renderer, type AssetServer } from '@automataframework/core'
import { module2D, scene2D, placeOf2D, clear2D, drawRect2D, drawCircle2D, drawLine2D, drawText2D, drawSprite2D,
  drawTilemap2D, drawEntities2D, view2D, playClip2D, cameraRig2D, useCamera2D, drawOnPlane2D, drawGizmoBox2D,
  drawGizmoLine2D, drawGizmoText2D } from '@automataframework/2d'
import { module3D, plainLook3D, scene3D, loadScene3D, placeOf3D, drawSprite3D, changeObject3D, createMeshBox3D,
  createMeshSphere3D, createMeshCapsule3D, createMeshCylinder3D, createMeshPlane3D, createMeshHeightmap3D, rayBox3D,
  raySphere3D, rayTriangle3D, rayMesh3D, boxesTouch3D, drawGizmoLine3D, drawGizmoBox3D, drawGizmoSphere3D,
  drawGizmoText3D } from '@automataframework/3d'
import { spawnFigure3D, playClip3D, cameraRig3D, useCamera3D, cameraRay3D, project3D, cameraMatrices3D,
} from '@automataframework/3d/scene'
import { loadCharacter3D } from '@automataframework/characters-3d'
import { loadEnvironment3D } from '@automataframework/worlds'
import { worldQuery2D } from '@automataframework/physics/2d'
import { worldQuery3D } from '@automataframework/physics'

const yard = shared('yard', { player: { x: 10, y: 12 } })
const enemy = trait('enemy', { health: 3 })
const follows = relation('follows')
const modules = [module2D()]
const room = module3D({ looks: [plainLook3D()] })
const applyHits = (simulation: Simulation) => simulation.query(enemy, position2D)
const combat = group('combat', [applyHits], { after: ['movement'] })
const systems = { onStart: [], onTick: [group('movement', []), combat], onPrepare: [], onDraw: [] }
startGame(defineGame({ modules, shared: [yard], traits: [enemy, position2D], systems }))
declare const simulation: Simulation, view: SimulationView, renderer: Renderer, assets: AssetServer
const { player } = simulation.shared(yard)
const scene = simulation.content(scene2D, 'yard')
const guard = placeOf2D(scene, 'guard')
const coin = placeOf2D(scene, 'coin')
const actor = simulation.spawn(enemy, position2D)
isDown(simulation, 'jump')
wasPressed(simulation, 'jump')
takePress(simulation, 'jump')
heldTicks(simulation, 'jump')
stick(simulation, 'move')
if (random(simulation) < 0.5) win(simulation)
else lose(simulation)
simulation.trigger(Events.hit, { position2D: guard })
const scored = event<number>('scored')
observe(scored, (game, points) => popup(game, 'score'))
const end = timerAfter(simulation, 30)
timerDone(simulation, end)
gameTick(simulation)
startTween(simulation, { target: { game: ['yard', 'player', 'x'] }, from: 10, to: 20, ticks: 30, ease: 'linear' })
startTimeline(simulation, { tracks: [], markers: [] })
stopScene(simulation, startScene(simulation, 'yard'))
playSound(simulation, 'coin')
playMusic(simulation, 'theme')
notice(simulation, 'found')
hint(simulation, { label: 'collect', at: coin })
clear2D(renderer)
drawRect2D(renderer, player, 8, 12)
drawCircle2D(renderer, coin, 4)
drawLine2D(renderer, player, guard)
drawText2D(renderer, 'Go', player)
drawOnPlane2D(renderer, 'road', () => drawSprite2D(renderer, 'coin', coin))
drawTilemap2D(renderer, 'field')
drawEntities2D(view, renderer)
const screen = view2D(renderer)
playClip2D(simulation, actor, 'walk')
cameraRig2D(simulation, 'follow')
useCamera2D(simulation, { target: actor })
loadScene3D(assets, 'room')
loadEnvironment3D(assets, 'garden')
loadCharacter3D(assets, 'guide')
const guide = spawnFigure3D(simulation.entities, 'guide')
playClip3D(simulation.entities, guide, 'wave')
const position3D = placeOf3D(simulation.content(scene3D, 'room'), 'door')
drawSprite3D(renderer, 'flag', { position3D, owner: 42 })
changeObject3D(simulation, 'door', { position3D })
const camera = { ...cameraRig3D(simulation, 'orbit').pose, near: 0.1, far: 100 }
useCamera3D(simulation, { target: guide })
const ray = cameraRay3D(camera, screen, player)
project3D(cameraMatrices3D(camera, screen), screen, position3D)
const mesh = createMeshBox3D(1, 2, 1)
createMeshSphere3D(2)
createMeshCapsule3D(0.5, 1)
createMeshCylinder3D(1, 2)
createMeshPlane3D(4, 4)
createMeshHeightmap3D([[0, 1], [1, 0]])
createImageColour(8, 8, 0xff0000)
createImageGradient(8, 8, 0, 0xffffff)
createImageChecked(8, 8, 0, 0xffffff)
createImageNoise(8, 8, 42)
distance2D(player, coin)
const low = { x: 0, y: 0, z: 0 }, high = { x: 1, y: 1, z: 1 }
const box = { low3D: low, high3D: high }
distance3D(low, high)
rayBox3D(ray, box)
raySphere3D(ray, low, 1)
rayTriangle3D(ray, low, high, position3D)
rayMesh3D(ray, mesh)
boxesTouch3D(box, box)
worldQuery2D(simulation)
worldQuery3D(simulation)
drawGizmoLine2D(renderer, player, coin)
drawGizmoBox2D(renderer, player, guard)
drawGizmoText2D(renderer, coin, 'Coin')
drawGizmoLine3D(renderer, low, high)
drawGizmoBox3D(renderer, low, high)
drawGizmoSphere3D(renderer, low, 1)
drawGizmoText3D(renderer, high, 'Door')
const hit = await renderer.shared(picking).at(32, 24, { layers: ['object'] })
```

Give feedback events their effects in `config/feel.json`. Gizmos last one frame with the matching editor module.
Picks use CSS pixels in the main canvas or named pane. Record a game command before changing simulation state.
