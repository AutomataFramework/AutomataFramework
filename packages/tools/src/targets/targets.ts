import { execFileSync } from 'node:child_process'
import { z } from 'zod'
import { executable } from '../dev/network.ts'
import type { ExportTarget, ToolModule } from '../lib/tool-module.ts'
import { buildSite } from './build.ts'
import { makeLink } from '../export/link.ts'
import { itchLimits } from './limits.ts'
import { archive, directory } from './package.ts'

const web: ExportTarget = {
  id: 'web',
  label: 'Web',
  settings: z.strictObject({}),
  limits: {},
  tags: ['web'],
  host: '@automataframework/shell',
  async validate() {
    return []
  },
  build(project, _settings, io) {
    return buildSite(this, project, io.folder)
  },
  package: directory,
  async publish(_made, _settings, io) {
    const messages: string[] = []
    let url = ''
    const result = await makeLink(
      { cwd: io.folder, env: { ...io.environment }, say: (line) => messages.push(line) },
      undefined,
      (address) => {
        url = address
      },
    )
    if (result) throw Error(messages.join('\n'))
    return { url }
  },
}
const itchSettings = z.strictObject({
  destination: z
    .string()
    .regex(/^[\w-]+\/[\w-]+:[\w-]+$/)
    .optional(),
})
const itch: ExportTarget<z.output<typeof itchSettings>> = {
  ...web,
  id: 'itch',
  label: 'itch.io',
  settings: itchSettings,
  limits: itchLimits,
  tags: ['web', 'itch'],
  package: archive,
  async publish(made, { destination }, { environment }) {
    const file = executable(environment['PATH'] ?? environment['Path'] ?? '', 'butler')
    if (!file) throw Error('Install butler and add it to PATH to publish to itch.io.')
    if (!destination) throw Error('Set targets.itch.settings.destination to owner/game:channel in config/export.json.')
    execFileSync(file, ['push', made.path, destination], { windowsHide: true, stdio: 'pipe' })
    return { url: 'https://' + destination.split('/')[0] + '.itch.io/' + destination.split('/')[1]!.split(':')[0] }
  },
}
export const exportTools: ToolModule = { name: 'automata', targets: [web, itch] }
