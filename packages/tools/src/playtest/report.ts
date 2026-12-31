import { lstatSync, mkdirSync, writeFileSync } from 'node:fs'
import { isAbsolute, join, relative, resolve, sep } from 'node:path'
import type { Io } from '../lib/command-types.ts'
import { fail, ok } from '../lib/result.ts'
import type { Play, Problem } from '@automataframework/core'
import type { ReadingStatus } from './probe.ts'
import type { PersonaName } from './timeline.ts'

export type Finding = {
  id: string
  test: 'risk' | 'fairness' | 'entropy' | 'pacing' | 'coldplay' | 'humans'
  level: 'fail' | 'warn' | 'note'
  seed?: number
  tick?: number
  persona?: PersonaName
  evidence: Record<string, number | string | boolean>
  play?: string
  fix: string
}
export type PlaytestReport = {
  format: 1
  kind: 'playtestReport'
  game: string
  build: string
  run: { seeds: number[]; seconds: number; players: number; state?: string }
  readings: Record<
    'progress' | 'vitality' | 'reward' | 'place' | 'hazards' | 'risks' | 'view2D' | 'evasive',
    ReadingStatus
  >
  results: { risk?: unknown; fairness?: unknown; entropy?: unknown; pacing?: unknown; humans?: unknown }
  findings: Finding[]
  coverage: { ticksPlayed: number; seedsFinished: number; stoppedEarly: boolean }
}

export function formatReportMarkdown(report: PlaytestReport) {
  const { game, build, run, coverage, findings } = report
  const lines = [
    `# Playtest of ${game} (${build})`,
    `Seeds ${run.seeds.join(', ')} · ${run.seconds}s · ${run.players} players`,
    `${coverage.ticksPlayed} ticks played, ${coverage.seedsFinished} seeds finished${coverage.stoppedEarly ? ' (stopped early)' : ''}.`,
    '## Readings',
    ...Object.entries(report.readings).map(([key, value]) => `- ${key} (${value})`),
    '## Findings',
  ]
  if (!findings.length) lines.push('No findings.')
  for (const finding of findings) {
    lines.push(`### ${finding.level} · ${finding.test} · ${finding.id}`)
    if (finding.seed !== undefined)
      lines.push(`Seed ${finding.seed}, tick ${finding.tick ?? '-'} ${finding.persona ?? ''}`.trim())
    lines.push(JSON.stringify(finding.evidence), finding.fix)
    if (finding.play) lines.push(`[Replay](${finding.play})`)
  }
  return lines.join('\n\n') + '\n'
}

export function writePlaytestReport(
  cwd: string,
  outputDir: string,
  report: PlaytestReport,
  evidencePlays: ReadonlyMap<Finding, Play>,
  section = '',
) {
  const files = new Map<string, string>()
  const findings = report.findings.map((finding) => {
    const play = evidencePlays.get(finding)
    if (!play) return finding
    if (!/^[\w-]+$/.test(finding.id)) throw Error('Invalid evidence id.')
    const stem = `evidence/${finding.id}-${finding.seed ?? play.seed}-${finding.tick ?? play.end.tick}`
    const text = JSON.stringify(play) + '\n'
    let path = stem + '.json'
    for (let suffix = 2; files.has(path); suffix++) {
      if (finding.test === 'fairness' && files.get(path) === text) break
      path = stem + '-' + suffix + '.json'
    }
    files.set(path, text)
    return { ...finding, play: path }
  })
  const result = { ...report, findings }
  files.set('report.json', JSON.stringify(result, null, 2) + '\n')
  files.set('report.md', formatReportMarkdown(result) + section)
  for (const [name, text] of files) {
    const local = relative(cwd, resolve(cwd, outputDir, name))
    if (isAbsolute(local) || local.split(sep).includes('..')) throw Error('Keep reports inside the game.')
    let path = cwd
    for (const part of local.split(sep)) {
      path = join(path, part)
      const entry = lstatSync(path, { throwIfNoEntry: false })
      if (entry?.isSymbolicLink() || (entry?.isFile() && entry.nlink > 1)) throw Error('Cannot write through a link.')
    }
    mkdirSync(join(path, '..'), { recursive: true })
    writeFileSync(path, text)
  }
  return result
}

export function finishReport(
  io: Io,
  output: string,
  report: PlaytestReport,
  evidence: Map<Finding, Play>,
  section: string,
) {
  const written = writePlaytestReport(io.cwd, output, report, evidence, section)
  const problems: Problem[] = []
  for (const finding of written.findings) {
    const message = `${finding.level} ${finding.id} ${JSON.stringify(finding.evidence)}`
    if (finding.level === 'fail')
      problems.push({ file: join(output, 'report.json'), line: 1, message, fix: finding.fix })
    else io.say(message + ' ' + finding.fix)
  }
  return problems.length ? fail(problems) : ok(written)
}
