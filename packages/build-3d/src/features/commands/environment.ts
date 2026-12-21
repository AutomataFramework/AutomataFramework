import { readFileSync, realpathSync } from 'node:fs'
import { join, sep } from 'node:path'
import { parseJson, type Problem, type Result } from '@automataframework/core'
import { z } from 'zod'
import { kitLibrary3D } from '../anatomy-pack/pack.ts'
import { checkedAnatomy3D } from '../anatomy-audit/audit.ts'
import { checkSectors3D } from '../plan-check/check.ts'
import { pictureClasses } from '../plan-decals/decals.ts'
import { listing } from '../build/build.ts'
const input = z.object({ id: z.string().optional().describe('The sector plan to check.') })
export const environmentCheck = {
  name: 'environment check',
  tool: 'environment_check',
  summary: 'Check sector plans and walking routes without writing files.',
  input,
  async run({ id }: z.infer<typeof input>, io: { cwd: string; say(line: string): void }): Promise<Result<string[]>> {
    const file = 'automata.json'
    const problems: Problem[] = []
    function read(path: string, line: number) {
      try {
        const root = realpathSync(join(io.cwd, 'public'))
        const target = realpathSync(join(root, path))
        if (target.startsWith(root + sep) && target.endsWith('.json')) return readFileSync(target, 'utf8')
      } catch {
        // Missing and inaccessible files have the same remedy.
      }
      problems.push({
        file,
        line,
        message: 'The game cannot read ' + path + '.',
        fix: 'Choose a readable JSON file inside public.',
      })
    }
    const text = read(file, 1)
    if (text === undefined) return { ok: false, problems }
    const parsed = parseJson(text)
    const manifest = listing.safeParse(parsed.ok ? parsed.value : null)
    if (!parsed.ok || !manifest.success)
      return {
        ok: false,
        problems: [
          {
            file,
            line: parsed.ok ? parsed.lineOf(['content']) : parsed.line,
            message: 'The game file list is unreadable.',
            fix: 'List each content file with its id, kind and path.',
          },
        ],
      }
    const ids: string[] = []
    for (const [index, entry] of manifest.data.content.entries()) {
      if (entry.kind !== 'sectors3D' || (id !== undefined && entry.id !== id)) continue
      ids.push(entry.id)
      const source = read(entry.path, parsed.lineOf(['content', index, 'path']))
      if (source === undefined) continue
      const result = checkSectors3D(source, entry)
      if (!result.ok) problems.push(...result.problems)
      else if (result.value.anatomy.length || result.value.decals.length) {
        const pictures = pictureClasses(manifest.data.assets)
        const audit = checkedAnatomy3D(result.value, entry.path, pictures, () => kitLibrary3D(io.cwd))
        if (!audit.ok) problems.push(...audit.problems)
      }
    }
    if (!ids.length)
      problems.push({
        file,
        line: parsed.lineOf(['content']),
        message: 'No matching sector plan is listed.',
        fix: 'List a sectors3D file and use its id.',
      })
    if (problems.length) return { ok: false, problems }
    io.say('Checked ' + ids.join(', ') + '.')
    return { ok: true, value: ids }
  },
}
