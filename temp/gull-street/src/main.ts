import { shaderKind } from '@automataframework/core'
import { readAsset, startGame } from '@automataframework/shell'
import { carLook, carShapes } from './car-look.ts'
import { gullStreet } from './game.ts'
import { eveningSky } from './sky.ts'
import { readTown } from './town.ts'

const file = async (path: string) => (await readAsset(path)).arrayBuffer()

const unpack = (bytes: ArrayBuffer) =>
  new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()

async function start() {
  const [town, cars] = await Promise.all([file('built/town.pack').then(unpack), file('built/cars.bin').then(carShapes)])
  const shaders = [eveningSky, carLook(cars)]
  startGame(gullStreet(readTown(town), cars, shaders), {
    // The page checks shader names against an empty list unless it is handed the game's own.
    kinds: { shader: shaderKind(shaders.map((shader) => shader.name)) },
  })
}
void start()
