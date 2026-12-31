export {
  defineAssetAdapter,
  type AssetCapability,
  type AuthMode,
  type AssetOutput,
  type AssetBrief,
  type AssetInput,
  type GenerateOptions,
  type AssetFile,
  type Provenance,
  type AssetResult,
  type AssetCandidate,
  type AdapterContext,
  type AssetAdapter,
} from './asset-adapters/contract/contract.ts'
export { extensionKind, type ExtensionManifest, type InspectorAction } from './extensions/manifest.ts'
export {
  defineTools,
  type ToolCommand,
  type ToolContext,
  type ToolResult,
  type ToolModule,
  type BuildStep,
  type ExportProject,
  type ExportFile,
  type ExportPackage,
  type ExportBuild,
  type ExportLimits,
  type ExportTarget,
} from './lib/tool-module.ts'
export type { PlaytestProbe, PlaytestPlace, PlaytestHazard, PlaytestSnapshot } from './playtest/probe.ts'
export type { ExportTargetId } from '@automataframework/core'
export { exportKind, type ExportSettings } from './lib/export-settings.ts'
export { exportProject as exportGame, checkProject as check } from './commands/builtins.ts'
export { socketPort } from './dev/socket.ts'
export { nodeFolder, liveContent } from './project/node-folder.ts'
export { gate } from './export/check.ts'
export { link } from './export/link.ts'
export { loadCommands, main } from './commands/registry.ts'
export type { Command, Io } from './commands/registry.ts'
export { findKeys, scanFolder } from './check-content/find-keys.ts'
export { assetSettings } from './lib/asset-settings.ts'
export type { AssetSettings, PixelArtSettings } from '@automataframework/core'
