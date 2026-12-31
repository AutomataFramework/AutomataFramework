import { writePng } from '../../../../../../world-builder/src/index.ts'
import { zipSync } from 'fflate'
import type { routes } from '../../../../lib/adapters.ts'

export const catalog = 'ambientcg.com/api/v2/full_json'
export const download = 'ambientcg.com/get'
export const delivery = 'acg-download.struffelproductions.com/file/ambientCG-Web/download/Wood001/Wood001_1K-PNG.zip'
export const link = 'https://' + download + '?file=Wood001_1K-PNG.zip'

export function material(downloadLink = link) {
  const downloads = [
    { attribute: '1K-JPG', downloadLink: 'https://ambientcg.com/wrong' },
    { attribute: '1K-PNG', downloadLink },
  ]
  return {
    assetId: 'Wood001',
    displayName: 'Dry oak',
    downloadFolders: { default: { downloadFiletypeCategories: { zip: { downloads } } } },
  }
}

function picture(color: (index: number) => number[]) {
  const pixels = new Uint8Array(32 * 32 * 4)
  for (let index = 0; index < pixels.length; index += 4) pixels.set([...color(index / 4), 255], index)
  return writePng({ width: 32, height: 32, pixels })
}

export function grey(value: number) {
  return picture(() => [value, value, value])
}

const maps = {
  'Wood001_1K-PNG_Color.png': grey(104),
  'Wood001_1K-PNG_NormalDX.png': grey(8),
  'maps/Wood001_1K_nOrMaLGl.PNG': picture(() => [128, 128, 255]),
  'Wood001_1K-PNG_AMBIENTOCCLUSION.png': grey(201),
  'Wood001_1K-PNG_roughness.png': grey(87),
  'Wood001_1K-PNG_Metalness.png': grey(12),
  'Wood001_1K_Displacement.png': picture((index) => Array(3).fill(43 + (index % 32))),
}

export function ambientcgRoutes(): ReturnType<typeof routes> {
  return {
    [catalog]: () => Response.json({ foundAssets: [material()] }),
    [download]: () => Response.redirect('https://' + delivery),
    [delivery]: () => new Response(Buffer.from(zipSync(maps))),
  }
}
