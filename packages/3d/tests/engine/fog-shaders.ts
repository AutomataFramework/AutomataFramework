import { readFileSync } from 'node:fs'

const baseline: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-1.snap', 'utf8'))
const injection: string[] = JSON.parse(readFileSync('tests/characterization/shaders-m4b-1-injection.snap', 'utf8'))

// M4B.1f combines history blending with injection. Keep the earlier inventory intact.
export const fogShaders = baseline
  .filter((line) => !line.startsWith('webgpu | fog blend | '))
  .map((line) => {
    if (!line.includes('fog inject | ')) return line
    const prefix = line.slice(0, line.lastIndexOf(' | ') + 3)
    const merged = injection.find((row) => row.startsWith(prefix))
    if (!merged) throw Error('Missing combined shader for ' + prefix)
    return merged
  })
