import { readFileSync } from 'node:fs'

/** Read the same GLTFExporter asset for replay and the GPU journey. */
export function outsideCloud() {
  return readFileSync(new URL('../fixtures/skinned-cloud/dust.glb', import.meta.url))
}
