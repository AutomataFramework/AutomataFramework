export function canSkipRun(run: { file: string; canSkip?: boolean }, skippable: (id: string) => boolean) {
  return run.canSkip ?? skippable(run.file)
}
