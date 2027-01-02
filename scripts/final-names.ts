import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { parseSync } from 'rolldown/utils'

type Surface = Record<string, string[]>

export function typescriptGlobals() {
  const files = execFileSync('node', ['node_modules/typescript/bin/tsc', '--listFilesOnly', '-p', 'tsconfig.json'], {
    encoding: 'utf8',
  })
  const names = new Set<string>()
  for (const file of files.split(/\r?\n/)) {
    if (!/[\\/]lib\.(?:es|dom)[\w.]*\.d\.ts$/.test(file)) continue
    const { program, errors } = parseSync(file, readFileSync(file, 'utf8'))
    if (errors.length) throw Error(file + ': ' + errors[0]!.message)
    for (const node of program.body) {
      if (node.type === 'VariableDeclaration') {
        for (const { id } of node.declarations) if (id.type === 'Identifier') names.add(id.name)
      } else if ('id' in node && node.id?.type === 'Identifier') names.add(node.id.name)
    }
  }
  return names
}

// Section 12.2 of M4B fixes these spatial names before their planar counterparts exist.
const spatialJoints = new Map([
  [
    '@automataframework/physics',
    [
      'jointSchema3D',
      'JointDescription3D',
      'JointHandle3D',
      'addJoint3D',
      'removeJoint3D',
      'RagdollJoint3D',
      'RagdollBone3D',
      'startRagdoll3D',
      'readRagdoll3D',
      'stopRagdoll3D',
    ],
  ],
  ['@automataframework/3d/scene', ['BonePose3D', 'setPhysicalPose3D']],
  ['@automataframework/3d', ['setPhysicalPose3D']],
])

export function finalNames(api: Surface, globals: Set<string>) {
  const entries = new Map<string, string[]>()
  for (const [entry, names] of Object.entries(api)) {
    for (const name of names) {
      if (!entries.has(name)) entries.set(name, [])
      entries.get(name)!.push(entry)
    }
  }
  return [...entries.keys()]
    .filter((name) => name.endsWith('3D'))
    .toSorted()
    .map((name) => {
      const bare = name.slice(0, -2)
      const pair = bare + '2D'
      const collision = entries.get(bare)
      const reason = entries.has(pair)
        ? 'Paired with `' + pair + '`'
        : collision
          ? 'Export `' + bare + '` in ' + collision.join(', ')
          : ['detachPart3D', 'breakPiece3D'].includes(name) &&
              entries.get(name)!.every((entry) => entry === '@automataframework/worlds')
            ? 'Spatial part API (M4B.7d and M4B.7j)'
            : name === 'setClosedBoxes3D' && entries.get(name)!.every((entry) => entry === '@automataframework/3d')
              ? 'Spatial light volume API (M4B.7k)'
              : ['Decal3D', 'addDecal3D', 'clearDecals3D'].includes(name) &&
                  entries.get(name)!.every((entry) => entry === '@automataframework/3d')
                ? 'Spatial decal API (M4B.4e)'
                : globals.has(bare)
                  ? 'TypeScript global `' + bare + '`'
                  : entries.get(name)!.every((entry) => spatialJoints.get(entry)?.includes(name))
                    ? 'Spatial joint API (M4B.7c)'
                    : undefined
      return { name, target: reason ? name : bare, reason }
    })
}

if (import.meta.main) {
  const api: Surface = JSON.parse(readFileSync(0, 'utf8'))
  const rows = finalNames(api, typescriptGlobals())
  console.log('| Original | Final | Reason for keeping the suffix |')
  console.log('| --- | --- | --- |')
  for (const { name, target, reason } of rows)
    console.log('| `' + name + '` | `' + target + '` | ' + (reason ?? '') + ' |')
}
