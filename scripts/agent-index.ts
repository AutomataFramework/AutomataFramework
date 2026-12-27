import { createHash } from 'node:crypto'
import { readFileSync, readdirSync } from 'node:fs'

export function agentIndex() {
  const skills = readdirSync('skills')
    .toSorted()
    .map((name) => {
      const url = `/skills/${name}/SKILL.md`
      const bytes = readFileSync(url.slice(1))
      const description = bytes.toString().match(/^description: (.+)$/m)?.[1]
      if (!description) throw Error('Missing description in ' + url)
      return {
        name,
        type: 'skill-md',
        description,
        url,
        digest: 'sha256:' + createHash('sha256').update(bytes).digest('hex'),
      }
    })
  return { $schema: 'https://schemas.agentskills.io/discovery/0.2.0/schema.json', skills }
}
