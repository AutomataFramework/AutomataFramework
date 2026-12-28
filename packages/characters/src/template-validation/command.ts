import { type Manifest, type Problem, type Result } from '@automataframework/core'
import { projectFigure3D, verified, TemplateFileError } from '../base-figure/load.ts'
import type { FigureFiles } from '../recipe-files/files.ts'
import { validateTemplate } from './validate.ts'

export async function checkTemplate(files: FigureFiles, id: string, file = 'automata.json'): Promise<Result<string>> {
  try {
    const source = await projectFigure3D(files.project, id)
    const { template, bytes } = typeof source === 'string' ? await verified(files.supplied, source) : source
    const report = await validateTemplate(template, bytes)
    if (report.ok) return { ok: true, value: JSON.stringify(report, null, 2) }
    return {
      ok: false,
      problems: report.problems.map((problem) => ({
        message: problem.message,
        fix: problem.fix,
        path: problem.path,
        file: typeof source === 'string' ? problem.file : source.file,
        line: typeof source === 'string' ? 1 : source.lineOf(problem.path.filter((step) => typeof step !== 'object')),
      })),
    }
  } catch (error) {
    if (error instanceof TemplateFileError) return { ok: false, problems: error.problems }
    const message =
      error instanceof Error && !('code' in error) && error.message
        ? error.message
        : 'Cannot read the template or model.'
    return {
      ok: false,
      problems: [
        {
          file,
          line: 1,
          message,
          fix: 'Check the template id, its file and its model3D asset in public/automata.json.',
        },
      ],
    }
  }
}

/**
 * Checks project templates against their source models.
 * @param files - Project and supplied figure files.
 * @param content - Content definitions to inspect.
 */
export async function checkTemplates(files: FigureFiles, content: Manifest['content']): Promise<Problem[]> {
  const problems: Problem[] = []
  for (const entry of content) {
    if (entry?.kind !== 'baseFigureTemplate3D') continue
    // oxlint-disable-next-line no-await-in-loop -- keep one model and its fitted meshes in memory at a time.
    const result = await checkTemplate(files, entry.id, entry.path)
    if (!result.ok) problems.push(...result.problems)
  }
  return problems
}
