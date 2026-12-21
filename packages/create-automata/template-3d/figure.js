import { cpSync } from 'node:fs'

for (const path of ['figures/automata-boy.json', 'models/automata-boy.glb']) {
  const source = import.meta.resolve('@automataframework/base-3d/' + path)
  cpSync(new URL(source), 'public/' + path)
}
