export async function readYard(path: string) {
  const response = await fetch(path)
  if (!response.ok) throw Error(path + ' is not there.')
  const file = await response.blob()
  if (path !== 'figures/keeper.json' || new URLSearchParams(location.search).get('surface') !== 'mesh') return file
  return new Blob([JSON.stringify({ ...JSON.parse(await file.text()), surface: 'mesh' })])
}
