import { readFileSync } from 'node:fs'
import { boneNames, readGlb, readRig } from '../../../src/scene.ts'
import { checked } from '../../lib/figure-fixture.ts'
import { poseResults } from './poses.ts'

export function template(name: string) {
  const file = new URL('../../../../base-figures/models/automata-' + name + '.glb', import.meta.url)
  const model = checked(readGlb(name, readFileSync(file)))
  return checked(readRig(model, name, boneNames('own')))
}

if (import.meta.main) console.log(JSON.stringify(await poseResults(template('boy'), template('girl'))))
