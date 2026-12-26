import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { assetDigest, type Sha256, firstUid, writeContent } from '@automataframework/core'
import type { BuildStep, ExportTarget, ToolModule } from '@automataframework/tools'
import { z } from 'zod'
import { scoreGoal } from './index.ts'

const folder = 'public/goals'
const output = folder + '/target.json'
const buildGoal: BuildStep = {
  name: 'score-goal',
  watch: ['score', folder],
  outputs: [output],
  async run(changed, context) {
    const input = join(context.folder, 'score/points.txt')
    if (!existsSync(input)) return { ok: true }
    const points = Number(readFileSync(input, 'utf8'))
    const goal = { format: 1, kind: 'scoreGoal', id: 'target', uid: firstUid('scoreGoal', 'target'), points }
    mkdirSync(join(context.folder, folder), { recursive: true })
    writeFileSync(join(context.folder, output), writeContent(scoreGoal, goal))
    context.say('score-goal ' + (changed.join(',') || 'full'))
    return { ok: true, files: [output] }
  },
}

const target: ExportTarget = {
  id: 'scoreboard',
  label: 'Scoreboard',
  host: 'external-extension',
  tags: ['scoreboard'],
  limits: {},
  settings: z.strictObject({}),
  async validate() {
    return []
  },
  async build(project, _, context) {
    const path = 'scoreboard.json'
    const data = new TextEncoder().encode(JSON.stringify(project.file('goals/target.json')))
    writeFileSync(join(context.folder, path), data)
    const file = { path, bytes: data.length, sha256: assetDigest(data) as Sha256 }
    return { folder: context.folder, files: [file], contentHash: project.contentHash }
  },
  async package(build, _, context) {
    const file = build.files[0]!
    mkdirSync(context.folder, { recursive: true })
    copyFileSync(join(build.folder, file.path), join(context.folder, file.path))
    return file
  },
}
export default {
  name: 'score',
  commands: [
    {
      name: 'show-score',
      tool: 'show_score',
      summary: 'Show the score goal.',
      input: z.strictObject({}),
      async run(_, context) {
        const goal = JSON.parse(readFileSync(join(context.folder, output), 'utf8'))
        context.say(String(goal.points))
        return { ok: true, data: goal.points }
      },
    },
  ],
  builds: [buildGoal],
  targets: [target],
} satisfies ToolModule
