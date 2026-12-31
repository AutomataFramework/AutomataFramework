import { readBuiltScene, readLightField } from '@automataframework/3d'
import { windowedIrradiance } from '@automataframework/3d/modern'
import { loadPhysics3D } from '@automataframework/physics'
import { readAsset, startGame } from '@automataframework/shell'
import { thinLight } from './build/light.ts'
import { noonhouse } from './game.ts'
import { furnish } from './set/index.ts'

const built = (file: string) => readAsset('built/house/' + file)
const bytes = async (file: string) => new Uint8Array(await (await built(file)).arrayBuffer())

async function main() {
  const [physics, light, shell] = await Promise.all([loadPhysics3D(), bytes('light.bin'), bytes('shell.glb')])
  const lightField = windowedIrradiance(readLightField(light))
  const { meshes } = readBuiltScene(shell, { light: lightField })
  startGame(
    await noonhouse(physics, async (file) => (await built(file)).json(), {
      meshes: [...meshes, ...furnish()],
      lightField: thinLight(lightField),
    }),
  )
}
void main()
