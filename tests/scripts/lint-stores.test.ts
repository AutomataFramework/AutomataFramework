import { expect, test } from 'bun:test'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

test('lint rejects subscriptions in systems and observers but allows a HUD listener', () => {
  const root = join(import.meta.dir, '../..')
  const directory = mkdtempSync(join(root, 'packages/core/node_modules/.cache-stores-'))
  try {
    const file = join(directory, 'src/game.ts')
    mkdirSync(join(directory, 'src'))
    writeFileSync(
      file,
      `
      function play(simulation) { simulation.shared(score).listen(refresh) }
      defineGame({ systems: { onTick: [play], onStart: [sim => sim.shared(score).subscribe(refresh)] } })
      observe(signal, sim => sim.shared(score).listen(refresh))
      function hud(store) { return store.subscribe(refresh) }
      export { hud }
      defineGame({ systems: { onTick: [() => presentationFlagOn(kept, 'sky')] } })
      defineGame({ systems: { onPrepare: [view => presentationFlagOn(view, 'sky')], onDraw: [renderer => presentationFlagOn(renderer, 'sky')] } })
    `,
    )
    const run = spawnSync(
      join(root, 'node_modules/.bin/oxlint'),
      ['-c', join(root, '.oxlintrc.json'), '--format=json', file],
      { cwd: root, encoding: 'utf8' },
    )
    const result = JSON.parse(run.stdout)
    expect(
      result.diagnostics.map((item: { labels: { span: { line: number } }[] }) => item.labels[0]!.span.line).toSorted(),
    ).toEqual([2, 3, 4, 7])
    expect(run.stdout).toContain('outside-systems')
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
}, 30000)
