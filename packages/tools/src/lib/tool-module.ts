import type { ContentKind, ContentProblem, Json, ProjectView, ExportTargetId, Sha256 } from '@automataframework/core'
import type { z } from 'zod'
import type { AssetAdapter } from '../asset-adapters/contract/contract.ts'
import type { Io } from './command-types.ts'
/** Supplies a tool with its working directory, environment and cancellation signal. */
export type ToolContext = {
  readonly folder: string
  readonly environment: Readonly<Record<string, string | undefined>>
  say(line: string): void
  readonly signal: AbortSignal
}
/** Reports the outcome of running a tool. */
export type ToolResult = { ok: boolean; data?: Json; files?: readonly string[] }
/** Defines a command contributed by a project tool. */
export type ToolCommand<Input extends z.ZodObject = z.ZodObject> = {
  readonly name: string
  readonly tool: string
  readonly summary: string
  readonly input: Input
  run(input: z.output<Input>, context: ToolContext): Promise<ToolResult>
}
/** Names a build operation and its watched inputs and outputs. */
export type BuildStep = {
  readonly name: string
  readonly watch: readonly string[]
  readonly outputs: readonly string[]
  run(changed: readonly string[], context: ToolContext): Promise<ToolResult>
}
/** Describes the project supplied to an export target. */
export type ExportProject = ProjectView & {
  readonly contentHash: string
  readonly extensions?: { index: string; omit(path: string): boolean; stripped: readonly string[] }
  readonly folder: string
  readonly id: string
  readonly name: string
  readonly version: string
}
/** Records an exported file's path, byte count and digest. */
export type ExportFile = { readonly path: string; readonly bytes: number; readonly sha256: Sha256 }
/** Lists the files and content hash of a completed export. */
export type ExportBuild = {
  readonly folder: string
  readonly files: readonly ExportFile[]
  readonly contentHash: string
}
/** Describes a packaged export by path, size and digest. */
export type ExportPackage = ExportFile
/** Bounds export sizes, paths, geometry and graphics memory. */
export type ExportLimits = {
  readonly files?: number
  readonly totalMegabytes?: number
  readonly fileMegabytes?: number
  readonly pathCharacters?: number
  readonly triangles?: number
  readonly splats?: number
  readonly gpuMegabytes?: number
  readonly textureMegabytes?: number
  readonly source?: { readonly url: string; readonly date: string }
}
/** Defines how to build or package for a platform. */
export type ExportTarget<Settings = unknown> = {
  readonly id: ExportTargetId
  readonly label: string
  readonly settings: z.ZodType<Settings>
  readonly limits: ExportLimits
  readonly tags: readonly string[]
  readonly host: string
  validate(project: ExportProject, settings: Settings): Promise<readonly ContentProblem[]>
  build(project: ExportProject, settings: Settings, io: ToolContext): Promise<ExportBuild>
  package(build: ExportBuild, settings: Settings, io: ToolContext): Promise<ExportPackage>
  publish?(made: ExportPackage, settings: Settings, io: ToolContext): Promise<{ url?: string }>
}

/** Groups commands and build services supplied by a tool. */
export type ToolModule = {
  readonly name: string
  readonly commands?: readonly ToolCommand[]
  readonly kinds?: readonly ContentKind[]
  readonly checks?: readonly ((project: ProjectView) => readonly ContentProblem[])[]
  /** Reserved for export in A-31b. */
  readonly targets?: readonly ExportTarget[]
  /** Reserved for project skills in A-35. */
  readonly skills?: readonly string[]
  readonly adapters?: readonly AssetAdapter[]
  readonly builds?: readonly BuildStep[]
}
export type Config = { modules: readonly ToolModule[] }
/**
 * Preserves the type of a project's tool configuration.
 * @param options - Tool configuration to return.
 */
export function defineTools(options: Config): Config {
  return options
}

export function context(io: Io): ToolContext {
  return { folder: io.cwd, environment: io.env, say: io.say, signal: new AbortController().signal }
}
